/**
 * OSFD DAO Discovery Pilot — Tezos Mainnet / Shadownet Workbench (BSP 300-001-TEZ)
 *
 * Capabilities:
 * - Live read-only Tezos network telemetry (TzKT head level, cycle, protocol)
 * - Lazy-loaded Beacon v4.8.1 wallet connect (Kukai, Temple, Umami, Ledger, AirGap)
 * - Live Tezos RPC Pre-Flight Typecheck (typecheck_code + typecheck_data)
 * - Direct wallet-signed FA2 Non-Transferable Certificate contract origination
 * - Live KT1 Contract Inspector (storage + certificates bigmap via TzKT)
 * - Direct wallet-signed issue_certificate (0 XTZ), revoke_certificate, and 2-step admin handoff
 */

(function () {
  "use strict";

  const CONTRACT = window.OSFD_TEZOS_CONTRACT;
  if (!CONTRACT) return;

  const BEACON_CDN =
    "https://cdn.jsdelivr.net/npm/@airgap/beacon-sdk@4.8.1/dist/walletbeacon.min.js";

  const tezosState = {
    networkId: "mainnet",
    walletAddress: null,
    beaconClient: null,
    activeKt1: "",
    headInfo: null
  };

  function utf8ToHex(str) {
    const bytes = new TextEncoder().encode(str);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function hexToUtf8(hex) {
    if (!hex || typeof hex !== "string") return "";
    try {
      const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
      const bytes = new Uint8Array(
        clean.match(/.{1,2}/g).map((b) => parseInt(b, 16))
      );
      return new TextDecoder().decode(bytes);
    } catch {
      return hex;
    }
  }

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function isValidTezosAddress(addr) {
    return /^(tz1|tz2|tz3|tz4|KT1)[1-9A-HJ-NP-Za-km-z]{33}$/.test((addr || "").trim());
  }

  function isValidKt1(addr) {
    return /^KT1[1-9A-HJ-NP-Za-km-z]{33}$/.test((addr || "").trim());
  }

  function getNet() {
    return CONTRACT.networks[tezosState.networkId] || CONTRACT.networks.mainnet;
  }

  function storageKeyForKt1(netId) {
    return `osfd_tezos_kt1_${netId}`;
  }

  function buildInitialStorage(adminAddress, metadataUrl) {
    return {
      prim: "Pair",
      args: [
        { string: adminAddress.trim() },
        {
          prim: "Pair",
          args: [
            [], // certificates big_map
            {
              prim: "Pair",
              args: [
                [], // ledger big_map
                {
                  prim: "Pair",
                  args: [
                    [
                      {
                        prim: "Elt",
                        args: [
                          { string: "" },
                          { bytes: utf8ToHex(metadataUrl.trim()) }
                        ]
                      }
                    ],
                    {
                      prim: "Pair",
                      args: [
                        { int: "0" }, // next_token_id
                        {
                          prim: "Pair",
                          args: [
                            { prim: "False" }, // paused
                            {
                              prim: "Pair",
                              args: [
                                { prim: "None" }, // pending_administrator
                                [] // token_metadata big_map
                              ]
                            }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    };
  }

  function buildIssueCertificateMicheline(recipient, conceptId, tokenInfoObj) {
    // Michelson map keys MUST be sorted in strict lexicographical order
    const sortedEntries = Object.keys(tokenInfoObj)
      .sort()
      .map((key) => ({
        prim: "Elt",
        args: [
          { string: key },
          { bytes: utf8ToHex(String(tokenInfoObj[key])) }
        ]
      }));

    return {
      prim: "Pair",
      args: [
        { string: recipient.trim() },
        {
          prim: "Pair",
          args: [{ string: conceptId.trim() }, sortedEntries]
        }
      ]
    };
  }

  function setStatus(elId, message, variant) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = `verify-status ${variant === "ok" ? "is-approved" : variant === "err" ? "is-error" : "is-warning"}`;
    el.textContent = message;
  }

  /* ------------------------------------------------------------------
     Live Tezos Network Telemetry (TzKT Read-Only)
     ------------------------------------------------------------------ */
  async function refreshNetworkTelemetry() {
    const net = getNet();
    const el = document.getElementById("tezos-live-telemetry");
    const faucetEl = document.getElementById("tezos-faucet-note");
    if (faucetEl) {
      faucetEl.hidden = net.id !== "shadownet";
    }
    if (!el) return;

    el.textContent = `QUERYING ${net.label.toUpperCase()} (${net.chainId})…`;
    try {
      const resp = await fetch(`${net.tzktApi}/v1/head`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const head = await resp.json();
      tezosState.headInfo = head;
      const protoShort = (head.protocol || "").slice(0, 12);
      el.textContent =
        `LIVE • ${net.label.toUpperCase()} • LEVEL ${Number(head.level).toLocaleString()} • CYCLE ${head.cycle} • PROTO ${protoShort}…`;
    } catch (err) {
      el.textContent =
        `${net.label.toUpperCase()} (${net.chainId}) • RPC ${net.rpcUrl} • Telemetry offline (${err.message})`;
    }
  }

  /* ------------------------------------------------------------------
     Beacon SDK Lazy Loader & Wallet Connection
     ------------------------------------------------------------------ */
  function loadBeaconSDK() {
    if (window.beacon && window.beacon.DAppClient) {
      return Promise.resolve(window.beacon);
    }
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${BEACON_CDN}"]`);
      if (existing) {
        existing.addEventListener("load", () => resolve(window.beacon));
        existing.addEventListener("error", () => reject(new Error("Failed to load Beacon SDK")));
        return;
      }
      const script = document.createElement("script");
      script.src = BEACON_CDN;
      script.async = true;
      script.onload = () => {
        if (window.beacon && window.beacon.DAppClient) {
          resolve(window.beacon);
        } else {
          reject(new Error("Beacon SDK loaded without DAppClient"));
        }
      };
      script.onerror = () => reject(new Error("Could not load Beacon SDK from CDN"));
      document.head.appendChild(script);
    });
  }

  function getBeaconNetworkPayload(beacon, net) {
    if (net.id === "mainnet") {
      return {
        type: (beacon.NetworkType && beacon.NetworkType.MAINNET) || "mainnet",
        rpcUrl: net.rpcUrl
      };
    }
    return {
      type: (beacon.NetworkType && beacon.NetworkType.CUSTOM) || "custom",
      name: "Tezos Shadownet",
      rpcUrl: net.rpcUrl
    };
  }

  async function ensureBeaconClient() {
    const beacon = await loadBeaconSDK();
    if (!tezosState.beaconClient) {
      const net = getNet();
      tezosState.beaconClient = new beacon.DAppClient({
        name: "OSFD DAO Discovery Pilot (BSP 300)",
        preferredNetwork:
          net.id === "mainnet"
            ? (beacon.NetworkType && beacon.NetworkType.MAINNET) || "mainnet"
            : (beacon.NetworkType && beacon.NetworkType.CUSTOM) || "custom"
      });
    }
    return { beacon, client: tezosState.beaconClient };
  }

  function renderWalletState() {
    const badge = document.getElementById("tezos-wallet-status");
    const connectBtn = document.getElementById("tezos-connect-btn");
    const disconnectBtn = document.getElementById("tezos-disconnect-btn");
    const adminInput = document.getElementById("orig-admin-address");

    if (tezosState.walletAddress) {
      badge.className = "verify-status is-approved";
      badge.textContent = `WALLET CONNECTED (${getNet().label.toUpperCase()}): ${tezosState.walletAddress}`;
      connectBtn.textContent = "Switch Wallet / Network";
      disconnectBtn.hidden = false;
      if (adminInput && !adminInput.value.trim()) {
        adminInput.value = tezosState.walletAddress;
        updateOctezCommand();
      }
    } else {
      badge.className = "verify-status is-warning";
      badge.textContent =
        "WALLET NOT CONNECTED — Connect Kukai, Temple, Umami, or Ledger via Beacon to sign Tezos operations directly from your device. No private keys ever leave your wallet.";
      connectBtn.textContent = "Connect Tezos Wallet (Beacon)";
      disconnectBtn.hidden = true;
    }
  }

  async function connectWallet() {
    const connectBtn = document.getElementById("tezos-connect-btn");
    connectBtn.disabled = true;
    setStatus("tezos-wallet-status", "LOADING BEACON SDK & REQUESTING WALLET PERMISSION…", "warn");
    try {
      const { beacon, client } = await ensureBeaconClient();
      const net = getNet();
      const permissions = await client.requestPermissions({
        network: getBeaconNetworkPayload(beacon, net)
      });
      tezosState.walletAddress = permissions.address;
      renderWalletState();
      updateOctezCommand();
    } catch (err) {
      tezosState.walletAddress = null;
      renderWalletState();
      setStatus(
        "tezos-wallet-status",
        `WALLET CONNECTION CANCELLED OR FAILED: ${err && err.message ? err.message : String(err)}`,
        "err"
      );
    } finally {
      connectBtn.disabled = false;
    }
  }

  async function disconnectWallet() {
    if (tezosState.beaconClient) {
      try {
        await tezosState.beaconClient.clearActiveAccount();
      } catch {
        // ignore cleanup error
      }
    }
    tezosState.walletAddress = null;
    renderWalletState();
  }

  /* ------------------------------------------------------------------
     Pre-Flight RPC Typecheck & Octez CLI Generator
     ------------------------------------------------------------------ */
  function updateOctezCommand() {
    const adminVal =
      (document.getElementById("orig-admin-address")?.value || "").trim() ||
      "<YOUR_TZ1_OR_MULTISIG_KT1>";
    const metaVal =
      (document.getElementById("orig-metadata-url")?.value || "").trim() ||
      CONTRACT.defaultMetadataUrl;
    const net = getNet();
    const hexUrl = utf8ToHex(metaVal);
    const storageTz = `Pair "${adminVal}" (Pair {} (Pair {} (Pair { Elt "" 0x${hexUrl} } (Pair 0 (Pair False (Pair None {}))))))`;

    const cmd = [
      `octez-client --endpoint ${net.rpcUrl} \\`,
      `  originate contract osfd_certificates_fa2 \\`,
      `  transferring 0 from <YOUR_KEY_ALIAS> \\`,
      `  running contracts/build/osfd_certificates_fa2.tz \\`,
      `  --init '${storageTz}' \\`,
      `  --burn-cap 1.5`
    ].join("\n");

    const pre = document.getElementById("tezos-octez-cmd");
    if (pre) pre.textContent = cmd;
  }

  async function runRpcPreflight() {
    const adminAddr = (document.getElementById("orig-admin-address").value || "").trim();
    const metaUrl = (document.getElementById("orig-metadata-url").value || "").trim();
    const net = getNet();

    if (!isValidTezosAddress(adminAddr)) {
      setStatus(
        "orig-status",
        "PRE-FLIGHT BLOCKED: Enter a valid Tezos admin address (tz1, tz2, tz3, tz4, or KT1).",
        "err"
      );
      return;
    }
    if (!/^https?:\/\/|^ipfs:\/\/|^tezos-storage:/.test(metaUrl)) {
      setStatus(
        "orig-status",
        "PRE-FLIGHT BLOCKED: Enter a valid TZIP-16 metadata URI (https://, ipfs://, or tezos-storage:).",
        "err"
      );
      return;
    }

    setStatus("orig-status", `RUNNING LIVE ${net.label.toUpperCase()} RPC TYPECHECK…`, "warn");
    try {
      const initStorage = buildInitialStorage(adminAddr, metaUrl);

      const codeResp = await fetch(
        `${net.rpcUrl}/chains/main/blocks/head/helpers/scripts/typecheck_code`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ program: CONTRACT.code, gas: "1040000" })
        }
      );
      if (!codeResp.ok) throw new Error(`code typecheck HTTP ${codeResp.status}`);
      const codeRes = await codeResp.json();

      const dataResp = await fetch(
        `${net.rpcUrl}/chains/main/blocks/head/helpers/scripts/typecheck_data`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: initStorage,
            type: CONTRACT.storageType,
            gas: "1040000"
          })
        }
      );
      if (!dataResp.ok) throw new Error(`storage typecheck HTTP ${dataResp.status}`);
      const dataRes = await dataResp.json();

      setStatus(
        "orig-status",
        `RPC PRE-FLIGHT PASSED ON ${net.label.toUpperCase()} — Michelson code & initial storage validated cleanly (code gas ${codeRes.gas}, storage gas ${dataRes.gas}). Ready for wallet origination.`,
        "ok"
      );
    } catch (err) {
      setStatus(
        "orig-status",
        `RPC PRE-FLIGHT ERROR: ${err && err.message ? err.message : String(err)}`,
        "err"
      );
    }
  }

  /* ------------------------------------------------------------------
     Direct Wallet-Signed Origination (Beacon)
     ------------------------------------------------------------------ */
  async function originateContract() {
    const adminAddr = (document.getElementById("orig-admin-address").value || "").trim();
    const metaUrl = (document.getElementById("orig-metadata-url").value || "").trim();
    const net = getNet();

    if (!tezosState.walletAddress) {
      setStatus("orig-status", "CONNECT WALLET FIRST: Click 'Connect Tezos Wallet (Beacon)' above.", "err");
      return;
    }
    if (!isValidTezosAddress(adminAddr)) {
      setStatus("orig-status", "INVALID ADMIN ADDRESS: Must be a valid tz1/tz2/tz3/tz4/KT1 address.", "err");
      return;
    }
    if (!metaUrl) {
      setStatus("orig-status", "MISSING METADATA URL: Provide a TZIP-16 metadata URI.", "err");
      return;
    }

    const btn = document.getElementById("orig-deploy-btn");
    btn.disabled = true;
    setStatus(
      "orig-status",
      `WAITING FOR WALLET SIGNATURE TO ORIGINATE ON ${net.label.toUpperCase()} (0 XTZ BALANCE + STORAGE BURN)…`,
      "warn"
    );

    try {
      const { client } = await ensureBeaconClient();
      const initStorage = buildInitialStorage(adminAddr, metaUrl);

      const response = await client.requestOperation({
        operationDetails: [
          {
            kind: "origination",
            balance: "0",
            script: {
              code: CONTRACT.code,
              storage: initStorage
            }
          }
        ]
      });

      const opHash = response.transactionHash;
      setStatus(
        "orig-status",
        `BROADCASTED TO ${net.label.toUpperCase()}! Op hash: ${opHash} — Polling TzKT for newly originated KT1 address…`,
        "warn"
      );

      // Poll TzKT up to 15 times (~45s) for the originated KT1 contract address
      let kt1 = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        await new Promise((r) => setTimeout(r, 3000));
        try {
          const r = await fetch(`${net.tzktApi}/v1/operations/originations/${opHash}`);
          if (r.ok) {
            const ops = await r.json();
            if (Array.isArray(ops) && ops.length && ops[0].originatedContract?.address) {
              kt1 = ops[0].originatedContract.address;
              break;
            }
          }
        } catch {
          // keep polling
        }
      }

      if (kt1) {
        setActiveKt1(kt1);
        setStatus(
          "orig-status",
          `ORIGINATED LIVE ON ${net.label.toUpperCase()}: ${kt1} (Op: ${opHash}). Loaded into Contract Inspector below.`,
          "ok"
        );
        await inspectContract(kt1);
      } else {
        setStatus(
          "orig-status",
          `OPERATION SENT (${opHash}). View on ${net.explorer}/${opHash} and paste the resulting KT1 address into the Inspector below once confirmed.`,
          "ok"
        );
      }
    } catch (err) {
      setStatus(
        "orig-status",
        `ORIGINATION CANCELLED OR FAILED: ${err && err.message ? err.message : String(err)}`,
        "err"
      );
    } finally {
      btn.disabled = false;
    }
  }

  /* ------------------------------------------------------------------
     Live KT1 Contract Inspector (TzKT Read-Only)
     ------------------------------------------------------------------ */
  function setActiveKt1(kt1) {
    const clean = (kt1 || "").trim();
    tezosState.activeKt1 = clean;
    const input = document.getElementById("inspect-kt1-input");
    if (input && input.value.trim() !== clean) input.value = clean;
    try {
      if (clean) localStorage.setItem(storageKeyForKt1(tezosState.networkId), clean);
    } catch {
      // ignore storage quota errors
    }
  }

  async function inspectContract(kt1Override) {
    const kt1 = (kt1Override || document.getElementById("inspect-kt1-input").value || "").trim();
    const net = getNet();
    const resultsEl = document.getElementById("inspect-results");

    if (!isValidKt1(kt1)) {
      setStatus("inspect-status", "Enter a valid Tezos contract address starting with KT1…", "err");
      return;
    }
    setActiveKt1(kt1);
    setStatus("inspect-status", `FETCHING LIVE STORAGE & CERTIFICATES FROM ${net.tzktApi}…`, "warn");

    try {
      const [metaResp, storageResp] = await Promise.all([
        fetch(`${net.tzktApi}/v1/accounts/${kt1}`),
        fetch(`${net.tzktApi}/v1/contracts/${kt1}/storage`)
      ]);
      if (!metaResp.ok || !storageResp.ok) {
        throw new Error(`Contract not found on ${net.label} (HTTP ${storageResp.status})`);
      }
      const acct = await metaResp.json();
      const storage = await storageResp.json();

      // Try reading certificates & ledger bigmaps if present
      let certRows = [];
      let ledgerMap = {};
      let tokenMetaMap = {};

      try {
        const [certsRes, ledgerRes, tmetaRes] = await Promise.all([
          fetch(`${net.tzktApi}/v1/contracts/${kt1}/bigmaps/certificates/keys?limit=50`),
          fetch(`${net.tzktApi}/v1/contracts/${kt1}/bigmaps/ledger/keys?limit=50`),
          fetch(`${net.tzktApi}/v1/contracts/${kt1}/bigmaps/token_metadata/keys?limit=50`)
        ]);
        if (certsRes.ok) certRows = await certsRes.json();
        if (ledgerRes.ok) {
          const lArr = await ledgerRes.json();
          lArr.forEach((item) => {
            ledgerMap[String(item.key)] = item.value;
          });
        }
        if (tmetaRes.ok) {
          const tmArr = await tmetaRes.json();
          tmArr.forEach((item) => {
            tokenMetaMap[String(item.key)] = item.value;
          });
        }
      } catch {
        // non-OSFD contract fallback
      }

      const shareUrl = `${window.location.origin}${window.location.pathname}?network=${net.id}&kt1=${kt1}#tezos`;

      resultsEl.innerHTML = `
        <div class="record-item">
          <div class="record-item-head">
            <h4>${escapeHTML(kt1)}</h4>
            <a class="btn btn-ghost btn-sm" href="${net.explorer}/${encodeURIComponent(kt1)}" target="_blank" rel="noopener noreferrer">
              View on TzKT Explorer ↗
            </a>
          </div>
          <div class="record-meta">
            NETWORK: ${escapeHTML(net.label)} • BALANCE: ${(Number(acct.balance || 0) / 1e6).toFixed(4)} XTZ • ISSUED TOKENS: ${escapeHTML(storage.next_token_id ?? "n/a")} • PAUSED: ${escapeHTML(String(storage.paused ?? "n/a"))}
          </div>
          <p style="margin-top: 8px; font-family: var(--font-mono); font-size: 0.78rem; word-break: break-all;">
            <strong>ADMIN:</strong> ${escapeHTML(storage.administrator || "Unknown")}<br />
            <strong>PENDING ADMIN:</strong> ${escapeHTML(storage.pending_administrator || "None")}<br />
            <strong>DIRECT SHARE LINK:</strong> <a href="${escapeHTML(shareUrl)}">${escapeHTML(shareUrl)}</a>
          </p>
        </div>

        <div style="margin-top: 12px;">
          <h4 style="margin: 0 0 8px; font-family: var(--font-mono); font-size: 0.76rem; text-transform: uppercase;">
            On-Chain Issued Certificates (${certRows.length})
          </h4>
          ${
            certRows.length === 0
              ? `<p class="info-callout" style="margin-bottom: 0;">No certificates issued on this contract yet. Use “Issue Certificate On-Chain” below once your records are verified.</p>`
              : `<div class="record-list">
                  ${certRows
                    .map((row) => {
                      const tid = String(row.key);
                      const v = row.value || {};
                      const holder = ledgerMap[tid] || "Unknown";
                      const info = (tokenMetaMap[tid] && tokenMetaMap[tid].token_info) || {};
                      const name = hexToUtf8(info.name) || `Certificate #${tid}`;
                      const desc = hexToUtf8(info.description) || "";
                      return `
                        <div class="record-item">
                          <div class="record-item-head">
                            <h4>#${escapeHTML(tid)} — ${escapeHTML(name)}</h4>
                            <span class="badge ${v.revoked ? "badge-question" : "badge-local"}">
                              ${v.revoked ? "REVOKED" : "ACTIVE • SOULBOUND"}
                            </span>
                          </div>
                          <div class="record-meta">
                            TRACK: ${escapeHTML(v.concept_id || "n/a")} • HOLDER: ${escapeHTML(holder)} • ISSUED: ${escapeHTML(v.issued_at || "")}
                          </div>
                          ${desc ? `<p>${escapeHTML(desc)}</p>` : ""}
                          ${v.revoked && v.revoke_reason ? `<p style="color: var(--accent-danger);"><strong>Revocation reason:</strong> ${escapeHTML(v.revoke_reason)}</p>` : ""}
                        </div>
                      `;
                    })
                    .join("")}
                </div>`
          }
        </div>
      `;

      setStatus(
        "inspect-status",
        `VERIFIED ON ${net.label.toUpperCase()}: Loaded live storage and ${certRows.length} certificate record(s) for ${kt1}.`,
        "ok"
      );
    } catch (err) {
      resultsEl.innerHTML = "";
      setStatus(
        "inspect-status",
        `INSPECTION FAILED: ${err && err.message ? err.message : String(err)}`,
        "err"
      );
    }
  }

  /* ------------------------------------------------------------------
     Direct Wallet-Signed Issuance & Governance Entrypoints (0 XTZ)
     ------------------------------------------------------------------ */
  async function issueCertificateOnChain(e) {
    e.preventDefault();
    const net = getNet();
    const kt1 = (document.getElementById("inspect-kt1-input").value || "").trim();
    const recipient = (document.getElementById("chain-recipient-addr").value || "").trim();
    const conceptId = document.getElementById("chain-concept-id").value;
    const certName = (document.getElementById("chain-cert-name").value || "").trim();
    const recipientLabel = (document.getElementById("chain-recipient-label").value || "").trim();
    const achievement = (document.getElementById("chain-achievement").value || "").trim();
    const issuer = (document.getElementById("chain-issuer").value || "").trim();
    const dateRange = (document.getElementById("chain-dates").value || "").trim();
    const confirmed = document.getElementById("chain-confirm-real").checked;

    if (!tezosState.walletAddress) {
      setStatus("chain-issue-status", "CONNECT WALLET FIRST to sign an on-chain issuance.", "err");
      return;
    }
    if (!isValidKt1(kt1)) {
      setStatus("chain-issue-status", "ORIGINATE OR ENTER A KT1 CONTRACT ADDRESS in the Inspector first.", "err");
      return;
    }
    if (!isValidTezosAddress(recipient)) {
      setStatus("chain-issue-status", "INVALID RECIPIENT ADDRESS: Must be a valid Tezos tz1/tz2/tz3/tz4/KT1 address.", "err");
      return;
    }
    if (!certName || !achievement || !issuer) {
      setStatus("chain-issue-status", "Fill in Certificate Title, Achievement, and Issuer.", "err");
      return;
    }

    const joined = `${certName} ${recipientLabel} ${achievement} ${issuer}`;
    if (net.id === "mainnet" && /fictional|sample|mock/i.test(joined)) {
      setStatus(
        "chain-issue-status",
        "MAINNET GUARDRAIL BLOCKED: Text contains 'Fictional', 'Sample', or 'Mock'. Replace with verified real details for Mainnet, or switch to Shadownet for testing.",
        "err"
      );
      return;
    }
    if (!confirmed) {
      setStatus(
        "chain-issue-status",
        "CONFIRM GUARDRAIL CHECKBOX before signing an immutable on-chain certificate.",
        "err"
      );
      return;
    }

    const btn = document.getElementById("chain-issue-btn");
    btn.disabled = true;
    setStatus("chain-issue-status", `AWAITING WALLET SIGNATURE ON ${net.label.toUpperCase()} (0 XTZ)…`, "warn");

    try {
      const { client } = await ensureBeaconClient();
      const tokenInfo = {
        name: certName,
        symbol: "OSFDCERT",
        decimals: "0",
        description: achievement,
        project: conceptId,
        issuer: issuer,
        date: dateRange || new Date().toISOString().slice(0, 10)
      };
      if (recipientLabel) tokenInfo.recipient_label = recipientLabel;

      const paramValue = buildIssueCertificateMicheline(recipient, conceptId, tokenInfo);

      const res = await client.requestOperation({
        operationDetails: [
          {
            kind: "transaction",
            amount: "0",
            destination: kt1,
            parameters: {
              entrypoint: "issue_certificate",
              value: paramValue
            }
          }
        ]
      });

      setStatus(
        "chain-issue-status",
        `ISSUED ON ${net.label.toUpperCase()}! Op hash: ${res.transactionHash} — View at ${net.explorer}/${res.transactionHash}`,
        "ok"
      );
    } catch (err) {
      setStatus(
        "chain-issue-status",
        `ISSUANCE CANCELLED OR FAILED: ${err && err.message ? err.message : String(err)}`,
        "err"
      );
    } finally {
      btn.disabled = false;
    }
  }

  async function runAdminGovernance(entrypoint, value, label) {
    const net = getNet();
    const kt1 = (document.getElementById("inspect-kt1-input").value || "").trim();
    if (!tezosState.walletAddress) {
      setStatus("gov-status", "CONNECT WALLET FIRST to sign a governance call.", "err");
      return;
    }
    if (!isValidKt1(kt1)) {
      setStatus("gov-status", "ENTER A VALID KT1 CONTRACT ADDRESS in the Inspector first.", "err");
      return;
    }
    setStatus("gov-status", `AWAITING WALLET SIGNATURE FOR ${label.toUpperCase()}…`, "warn");
    try {
      const { client } = await ensureBeaconClient();
      const res = await client.requestOperation({
        operationDetails: [
          {
            kind: "transaction",
            amount: "0",
            destination: kt1,
            parameters: { entrypoint, value }
          }
        ]
      });
      setStatus(
        "gov-status",
        `${label.toUpperCase()} BROADCASTED ON ${net.label.toUpperCase()}: ${res.transactionHash}`,
        "ok"
      );
    } catch (err) {
      setStatus(
        "gov-status",
        `${label.toUpperCase()} FAILED: ${err && err.message ? err.message : String(err)}`,
        "err"
      );
    }
  }

  /* ------------------------------------------------------------------
     Wire Event Listeners
     ------------------------------------------------------------------ */
  function initTezosUI() {
    const netSelect = document.getElementById("tezos-network-select");
    if (!netSelect) return;

    // Check URL query params (?network=mainnet&kt1=KT1...)
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("network") === "shadownet" || qs.get("network") === "mainnet") {
      tezosState.networkId = qs.get("network");
      netSelect.value = tezosState.networkId;
    }

    const metaInput = document.getElementById("orig-metadata-url");
    if (metaInput && !metaInput.value) {
      metaInput.value = CONTRACT.defaultMetadataUrl;
    }

    // Restore saved KT1 for active network
    const restoreSavedKt1 = () => {
      const fromQs = qs.get("kt1");
      let saved = "";
      try {
        saved = localStorage.getItem(storageKeyForKt1(tezosState.networkId)) || "";
      } catch {
        // ignore
      }
      const chosen = isValidKt1(fromQs) ? fromQs : saved;
      document.getElementById("inspect-kt1-input").value = chosen;
      tezosState.activeKt1 = chosen;
      if (isValidKt1(chosen)) {
        inspectContract(chosen);
      }
    };

    netSelect.addEventListener("change", () => {
      tezosState.networkId = netSelect.value;
      updateOctezCommand();
      refreshNetworkTelemetry();
      renderWalletState();
      restoreSavedKt1();
    });

    document.getElementById("orig-admin-address").addEventListener("input", updateOctezCommand);
    document.getElementById("orig-metadata-url").addEventListener("input", updateOctezCommand);

    document.getElementById("tezos-connect-btn").addEventListener("click", connectWallet);
    document.getElementById("tezos-disconnect-btn").addEventListener("click", disconnectWallet);
    document.getElementById("orig-preflight-btn").addEventListener("click", runRpcPreflight);
    document.getElementById("orig-deploy-btn").addEventListener("click", originateContract);
    document.getElementById("inspect-kt1-btn").addEventListener("click", () => inspectContract());
    document.getElementById("chain-issue-form").addEventListener("submit", issueCertificateOnChain);

    document.getElementById("tezos-copy-octez-btn").addEventListener("click", async () => {
      const text = document.getElementById("tezos-octez-cmd").textContent;
      try {
        await navigator.clipboard.writeText(text);
        setStatus("orig-status", "COPIED octez-client origination command to clipboard.", "ok");
      } catch {
        setStatus("orig-status", "Select and copy the octez-client command box manually.", "warn");
      }
    });

    document.getElementById("gov-propose-btn").addEventListener("click", () => {
      const addr = (document.getElementById("gov-new-admin").value || "").trim();
      if (!isValidTezosAddress(addr)) {
        setStatus("gov-status", "Enter a valid Tezos tz1/tz2/tz3/tz4 or tzSafe KT1 address.", "err");
        return;
      }
      runAdminGovernance("propose_administrator", { string: addr }, "Propose Administrator");
    });

    document.getElementById("gov-accept-btn").addEventListener("click", () => {
      runAdminGovernance("accept_administrator", { prim: "Unit" }, "Accept Administrator");
    });

    document.getElementById("gov-revoke-btn").addEventListener("click", () => {
      const tid = (document.getElementById("gov-revoke-id").value || "").trim();
      const reason = (document.getElementById("gov-revoke-reason").value || "").trim();
      if (!/^\d+$/.test(tid) || !reason) {
        setStatus("gov-status", "Provide a numeric token_id and a revocation reason.", "err");
        return;
      }
      runAdminGovernance(
        "revoke_certificate",
        { prim: "Pair", args: [{ int: tid }, { string: reason }] },
        "Revoke Certificate"
      );
    });

    renderWalletState();
    updateOctezCommand();
    refreshNetworkTelemetry();
    restoreSavedKt1();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTezosUI);
  } else {
    initTezosUI();
  }
})();

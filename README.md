# OSFD DAO Discovery Pilot — Bell Labs Utility & Tezos Registry (BSP 100 / 200 / 300)

A self-contained Bell Labs Utility web application paired with a SmartPy 0.25.3 compiled & Tezos Mainnet RPC-verified **Non-Transferable FA2 Certificate Registry** (`TZIP-12` / `TZIP-16` / `TZIP-21`).

## Live Public URL
- **App & TZIP-16 Host:** `https://mhoydich.github.io/osfd-dao-discovery-pilot/`
- **TZIP-16 Metadata:** `https://mhoydich.github.io/osfd-dao-discovery-pilot/tzip16.json`
- **SmartPy Source:** `contracts/osfd_certificates_fa2.py`
- **Compiled Michelson / Micheline:** `contracts/build/osfd_certificates_fa2.tz` & `contracts/build/osfd_certificates_fa2.json`

## Architecture
1. **Off-Chain Discovery (`BSP 100` & `BSP 200`)**
   - Visually prioritizes **Mayans** (`BSP 100-001-PRI`) and **Cartography / Adventure Networks** (`BSP 100-002-PRI`) above **Team Nouns**, **ChannelXYZ**, and **University**.
   - Clearly fictional sample records; unknown missions, affiliations, people, and histories are tracked explicitly as **Open Questions**.
   - Historical `1 ETH` creative labels are omitted (not current prices).
   - Includes guided **Create Offering Draft** wizard and watermarked **Certificate Builder (Mock)** workflow.
2. **On-Chain Tezos Registry (`BSP 300-001-TEZ`)**
   - Supports **Tezos Mainnet** (`NetXdQprcVkpaWU`) and **Tezos Shadownet** (`NetXsqzbfFenSTS`, the active 2026 Tezos testnet succeeding retired Ghostnet).
   - Strictly **soulbound / non-transferable** (`FA2_TX_DENIED`, `FA2_OPERATORS_UNSUPPORTED`) and **non-financial** (`OSFD_NO_XTZ_ACCEPTED` rejects any non-zero mutez).
   - Safe **2-step administrator handoff** (`propose_administrator` → `accept_administrator`) for migrating from an initial `tz1` wallet to a `tzSafe` multisig (`KT1`).
   - **Self-custodied Beacon v4.8.1 signing** (Kukai, Temple, Umami, Ledger, AirGap) + live Tezos RPC Pre-Flight Typecheck + live TzKT `KT1` Contract Inspector + `octez-client` CLI fallback.

## Running Locally Without Installation
Double-click `index.html` to open directly in Safari, Chrome, or Firefox (`file://`), or serve with `python3 -m http.server 8000`.

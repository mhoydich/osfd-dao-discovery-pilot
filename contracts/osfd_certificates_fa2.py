"""
OSFD DAO Discovery Pilot — Minimal Non-Transferable FA2 Certificate Registry
Bell Labs Utility Specification: BSP 300-001-TEZ (TZIP-12 / TZIP-16 / TZIP-21)

Properties:
- Compact, zero-bloat FA2 NFT contract compiled to clean Michelson (<15 KB JSON).
- Strictly non-transferable (soulbound): `transfer` fails with `FA2_TX_DENIED`;
  `update_operators` fails with `FA2_OPERATORS_UNSUPPORTED`.
- Non-financial guardrail: rejects any attached XTZ (`sp.amount == sp.mutez(0)`).
- Two-step administrator handoff (`propose_administrator` -> `accept_administrator`)
  for safe migration from an initial tz1/tz2/tz3 wallet to a tzSafe multisig (KT1).
- Pause circuit breaker + auditable revocation (`revoked` flag + reason preserved).
- TzKT-indexed Michelson events (`certificate_issued`, `certificate_revoked`).
"""

import smartpy as sp


@sp.module
def main():
    t_balance_of_request: type = sp.record(
        owner=sp.address,
        token_id=sp.nat,
    ).layout(("owner", "token_id"))

    t_balance_of_response: type = sp.record(
        request=t_balance_of_request,
        balance=sp.nat,
    ).layout(("request", "balance"))

    t_balance_of_params: type = sp.record(
        requests=sp.list[t_balance_of_request],
        callback=sp.contract[sp.list[t_balance_of_response]],
    ).layout(("requests", "callback"))

    t_transfer_tx: type = sp.record(
        to_=sp.address,
        token_id=sp.nat,
        amount=sp.nat,
    ).layout(("to_", ("token_id", "amount")))

    t_transfer_batch: type = sp.list[
        sp.record(
            from_=sp.address,
            txs=sp.list[t_transfer_tx],
        ).layout(("from_", "txs"))
    ]

    t_operator_param: type = sp.record(
        owner=sp.address,
        operator=sp.address,
        token_id=sp.nat,
    ).layout(("owner", ("operator", "token_id")))

    t_update_operators_params: type = sp.list[
        sp.variant(
            add_operator=t_operator_param,
            remove_operator=t_operator_param,
        )
    ]

    t_token_metadata_value: type = sp.record(
        token_id=sp.nat,
        token_info=sp.map[sp.string, sp.bytes],
    ).layout(("token_id", "token_info"))

    t_cert_record: type = sp.record(
        concept_id=sp.string,
        issued_at=sp.timestamp,
        revoked=sp.bool,
        revoke_reason=sp.string,
    ).layout(("concept_id", ("issued_at", ("revoked", "revoke_reason"))))

    t_issue_params: type = sp.record(
        recipient=sp.address,
        concept_id=sp.string,
        token_info=sp.map[sp.string, sp.bytes],
    ).layout(("recipient", ("concept_id", "token_info")))

    t_revoke_params: type = sp.record(
        token_id=sp.nat,
        reason=sp.string,
    ).layout(("token_id", "reason"))

    class OsfdCertificatesFA2(sp.Contract):
        def __init__(self, administrator, metadata):
            self.data.administrator = sp.cast(administrator, sp.address)
            self.data.pending_administrator = sp.cast(None, sp.option[sp.address])
            self.data.paused = False
            self.data.next_token_id = sp.nat(0)
            self.data.metadata = sp.cast(metadata, sp.big_map[sp.string, sp.bytes])
            self.data.ledger = sp.cast(sp.big_map(), sp.big_map[sp.nat, sp.address])
            self.data.token_metadata = sp.cast(
                sp.big_map(),
                sp.big_map[sp.nat, t_token_metadata_value],
            )
            self.data.certificates = sp.cast(
                sp.big_map(),
                sp.big_map[sp.nat, t_cert_record],
            )

        # ----- TZIP-12 FA2 Standard Entrypoints -----

        @sp.entrypoint
        def transfer(self, batch):
            """Soulbound policy: all token transfers are denied."""
            sp.cast(batch, t_transfer_batch)
            raise "FA2_TX_DENIED"

        @sp.entrypoint
        def update_operators(self, actions):
            """Soulbound policy: operators are unsupported."""
            sp.cast(actions, t_update_operators_params)
            raise "FA2_OPERATORS_UNSUPPORTED"

        @sp.entrypoint
        def balance_of(self, params):
            """TZIP-12 standard balance_of callback entrypoint."""
            sp.cast(params, t_balance_of_params)
            responses = []
            for req in params.requests:
                assert req.token_id < self.data.next_token_id, "FA2_TOKEN_UNDEFINED"
                bal = sp.nat(0)
                if req.token_id in self.data.ledger:
                    if self.data.ledger[req.token_id] == req.owner:
                        bal = sp.nat(1)
                responses.push(sp.record(request=req, balance=bal))
            sp.transfer(reversed(responses), sp.mutez(0), params.callback)

        # ----- OSFD Certificate Issuance & Governance Entrypoints -----

        @sp.entrypoint
        def issue_certificate(self, params):
            """(Admin only) Issue a non-transferable FA2 certificate. Rejects any XTZ."""
            sp.cast(params, t_issue_params)
            assert sp.amount == sp.mutez(0), "OSFD_NO_XTZ_ACCEPTED"
            assert sp.sender == self.data.administrator, "FA2_NOT_ADMIN"
            assert not self.data.paused, "OSFD_CONTRACT_PAUSED"

            token_id = self.data.next_token_id
            self.data.token_metadata[token_id] = sp.record(
                token_id=token_id,
                token_info=params.token_info,
            )
            self.data.ledger[token_id] = params.recipient
            self.data.certificates[token_id] = sp.record(
                concept_id=params.concept_id,
                issued_at=sp.now,
                revoked=False,
                revoke_reason="",
            )
            self.data.next_token_id += 1
            sp.emit(
                sp.record(
                    token_id=token_id,
                    recipient=params.recipient,
                    concept_id=params.concept_id,
                ),
                tag="certificate_issued",
            )

        @sp.entrypoint
        def revoke_certificate(self, params):
            """(Admin only) Mark an existing certificate revoked while preserving history."""
            sp.cast(params, t_revoke_params)
            assert sp.amount == sp.mutez(0), "OSFD_NO_XTZ_ACCEPTED"
            assert sp.sender == self.data.administrator, "FA2_NOT_ADMIN"
            assert params.token_id in self.data.certificates, "FA2_TOKEN_UNDEFINED"

            cert = self.data.certificates[params.token_id]
            cert.revoked = True
            cert.revoke_reason = params.reason
            self.data.certificates[params.token_id] = cert
            sp.emit(
                sp.record(
                    token_id=params.token_id,
                    reason=params.reason,
                ),
                tag="certificate_revoked",
            )

        @sp.entrypoint
        def set_paused(self, paused):
            """(Admin only) Pause or resume new certificate issuance."""
            sp.cast(paused, sp.bool)
            assert sp.amount == sp.mutez(0), "OSFD_NO_XTZ_ACCEPTED"
            assert sp.sender == self.data.administrator, "FA2_NOT_ADMIN"
            self.data.paused = paused

        @sp.entrypoint
        def set_metadata(self, k, v):
            """(Admin only) Update a TZIP-16 contract metadata entry."""
            sp.cast(k, sp.string)
            sp.cast(v, sp.bytes)
            assert sp.amount == sp.mutez(0), "OSFD_NO_XTZ_ACCEPTED"
            assert sp.sender == self.data.administrator, "FA2_NOT_ADMIN"
            self.data.metadata[k] = v

        @sp.entrypoint
        def propose_administrator(self, new_admin):
            """(Admin only) Step 1 of 2-step administrator handoff (safe for multisig migration)."""
            sp.cast(new_admin, sp.address)
            assert sp.amount == sp.mutez(0), "OSFD_NO_XTZ_ACCEPTED"
            assert sp.sender == self.data.administrator, "FA2_NOT_ADMIN"
            self.data.pending_administrator = sp.Some(new_admin)

        @sp.entrypoint
        def accept_administrator(self):
            """(Pending admin only) Step 2 of 2-step administrator handoff."""
            assert sp.amount == sp.mutez(0), "OSFD_NO_XTZ_ACCEPTED"
            match self.data.pending_administrator:
                case Some(pending):
                    assert sp.sender == pending, "OSFD_NOT_PENDING_ADMIN"
                    self.data.administrator = pending
                    self.data.pending_administrator = None
                case None:
                    raise "OSFD_NO_PENDING_ADMIN"

        # ----- On-Chain Views -----

        @sp.onchain_view
        def get_balance(self, params):
            """Returns 1 if owner holds token_id else 0."""
            sp.cast(params, t_balance_of_request)
            assert params.token_id < self.data.next_token_id, "FA2_TOKEN_UNDEFINED"
            bal = sp.nat(0)
            if params.token_id in self.data.ledger:
                if self.data.ledger[params.token_id] == params.owner:
                    bal = sp.nat(1)
            return bal

        @sp.onchain_view
        def is_certificate_valid(self, token_id):
            """Returns True iff certificate exists and has not been revoked."""
            sp.cast(token_id, sp.nat)
            if token_id in self.data.certificates:
                return not self.data.certificates[token_id].revoked
            else:
                return False

        @sp.onchain_view
        def get_certificate_status(self, token_id):
            """Returns certificate audit record and holder address."""
            sp.cast(token_id, sp.nat)
            assert token_id in self.data.certificates, "FA2_TOKEN_UNDEFINED"
            cert = self.data.certificates[token_id]
            return sp.record(
                holder=self.data.ledger[token_id],
                concept_id=cert.concept_id,
                issued_at=cert.issued_at,
                revoked=cert.revoked,
                revoke_reason=cert.revoke_reason,
            )


def _utf8_hex(s: str):
    return sp.bytes("0x" + s.encode("utf-8").hex())


@sp.add_test()
def test_osfd_certificates_fa2():
    sc = sp.test_scenario("osfd_certificates_fa2")
    sc.h1("OSFD DAO Discovery Pilot — Minimal FA2 Non-Transferable Certificates")

    admin = sp.test_account("admin")
    multisig = sp.test_account("multisig")
    alice = sp.test_account("alice")
    bob = sp.test_account("bob")

    contract_metadata = sp.scenario_utils.metadata_of_url(
        "https://mhoydich.github.io/osfd-dao-discovery-pilot/tzip16.json"
    )

    c = main.OsfdCertificatesFA2(
        administrator=admin.address,
        metadata=contract_metadata,
    )
    sc += c

    cert_meta = {
        "name": _utf8_hex("OSFD Pilot Certificate #0 — Mayans Track"),
        "symbol": _utf8_hex("OSFDCERT"),
        "decimals": _utf8_hex("0"),
    }

    # 1. Admin issues a non-transferable certificate (0 mutez)
    c.issue_certificate(
        recipient=alice.address,
        concept_id="mayans",
        token_info=cert_meta,
        _sender=admin,
    )
    sc.verify(c.data.ledger[0] == alice.address)
    sc.verify(c.data.next_token_id == 1)
    sc.verify(c.get_balance(sp.record(owner=alice.address, token_id=0)) == 1)
    sc.verify(c.get_balance(sp.record(owner=bob.address, token_id=0)) == 0)
    sc.verify(c.is_certificate_valid(0) == True)

    # 2. Rejects non-zero XTZ (non-financial guardrail)
    c.issue_certificate(
        recipient=bob.address,
        concept_id="cartography",
        token_info=cert_meta,
        _sender=admin,
        _amount=sp.tez(1),
        _valid=False,
        _exception="OSFD_NO_XTZ_ACCEPTED",
    )

    # 3. Non-admin cannot issue
    c.issue_certificate(
        recipient=bob.address,
        concept_id="cartography",
        token_info=cert_meta,
        _sender=alice,
        _valid=False,
        _exception="FA2_NOT_ADMIN",
    )

    # 4. Soulbound: transfers and operator updates are strictly denied
    c.transfer(
        [
            sp.record(
                from_=alice.address,
                txs=[sp.record(to_=bob.address, token_id=0, amount=1)],
            )
        ],
        _sender=alice,
        _valid=False,
        _exception="FA2_TX_DENIED",
    )
    c.update_operators(
        [
            sp.variant(
                "add_operator",
                sp.record(owner=alice.address, operator=bob.address, token_id=0),
            )
        ],
        _sender=alice,
        _valid=False,
        _exception="FA2_OPERATORS_UNSUPPORTED",
    )

    # 5. Pause circuit breaker blocks issuance until unpaused
    c.set_paused(True, _sender=admin)
    c.issue_certificate(
        recipient=bob.address,
        concept_id="cartography",
        token_info=cert_meta,
        _sender=admin,
        _valid=False,
        _exception="OSFD_CONTRACT_PAUSED",
    )
    c.set_paused(False, _sender=admin)

    # 6. Revocation preserves history and flips is_certificate_valid to False
    c.revoke_certificate(
        token_id=0,
        reason="Superseded by verified v2 charter record",
        _sender=admin,
    )
    sc.verify(c.is_certificate_valid(0) == False)
    sc.verify(c.data.certificates[0].revoked == True)

    # 7. Safe 2-step admin handoff to multisig
    c.propose_administrator(multisig.address, _sender=admin)
    c.accept_administrator(
        _sender=bob,
        _valid=False,
        _exception="OSFD_NOT_PENDING_ADMIN",
    )
    c.accept_administrator(_sender=multisig)
    sc.verify(c.data.administrator == multisig.address)
    sc.verify(c.data.pending_administrator == None)

    # Old admin can no longer issue; new multisig admin can
    c.issue_certificate(
        recipient=bob.address,
        concept_id="cartography",
        token_info=cert_meta,
        _sender=admin,
        _valid=False,
        _exception="FA2_NOT_ADMIN",
    )
    c.issue_certificate(
        recipient=bob.address,
        concept_id="cartography",
        token_info=cert_meta,
        _sender=multisig,
    )
    sc.verify(c.data.next_token_id == 2)
    sc.verify(c.is_certificate_valid(1) == True)

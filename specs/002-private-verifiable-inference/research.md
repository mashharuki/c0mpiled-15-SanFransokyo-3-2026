# Research decisions

- Use RFC 9497 verifiable OPRF rather than plain hashed identifiers. A party's raw identifier file can be held by its own process; the sender's proof authenticates blinded evaluation under the selected key. Set membership still relies on the receiver's signed assertion at audit time. [RFC 9497](https://www.rfc-editor.org/rfc/rfc9497.html)
- Use Noir to describe constraints and Barretenberg to prove and verify them. Put weight selection, feature-bit constraints, the commitment, and final risk in the circuit. Use the same quantized likelihood computation for evaluating the published model. [Noir proving and verification](https://www.noir-lang.org/docs/getting_started_manually)
- Use SHA-256 over the fixed byte sequence context (30 bytes), salt (16 bytes) and three binary features (three bytes). Sign the commitment in the PSI receipt and require it as a public input of the proof. Domain-separate the request context and include all charge and model terms.

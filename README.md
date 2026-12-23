# crypto-lab-scloud-vault

## What It Is

Scloud+ Explorer is an interactive, **client-side** browser demo that teaches **Scloud+**, a post-quantum Key Encapsulation Mechanism (KEM) from China — ePrint 2024/1306 (Wang et al., Tsinghua / Huawei / PBC), presented at SSR 2024. The browser implements a teaching KEM inspired by that design.

Scloud+ is a lattice-based KEM built on the **unstructured** Learning With Errors (LWE) problem, featuring **ternary secrets** with fixed Hamming weight, **centered-binomial** error, **Barnes-Wall BW₃₂ lattice coding** for error correction, and a **Fujisaki-Okamoto-style transform** with implicit rejection. The authors analyze chosen-ciphertext security for their proposal under stated assumptions.

Every cryptographic primitive — SHA3-256/512, SHAKE-256, BW₃₂ encode/decode, ternary + binomial sampling, and the full KEM round-trip — is implemented in **pure TypeScript** with zero runtime dependencies, and runs entirely in your browser.

> **Learning tool, not a library.** The in-browser KEM uses full matrix LWE (`B` and `S` are `n×32`, not single vectors), but simplifies the official message geometry, BW₃₂ coding, and byte encoding. Its output is therefore not byte-compatible with the official parameter sets, whose published sizes are shown alongside. Not constant-time, not audited, not for production.

## When to Use It

- Use it to learn how an **unstructured-LWE KEM** differs from structured (module-lattice) schemes like ML-KEM, with to-scale size comparisons against FrodoKEM and ML-KEM.
- Use it to walk a full **KeyGen → Encaps → Decaps → FO check** round-trip on toy parameters, seeing ternary sampling, BW₃₂ coding, and implicit rejection step by step.
- Use it to reason about the **conservative-vs-performance tradeoff** in post-quantum KEM selection, with the real cryptanalysis history laid out honestly.
- Do NOT use it as a library or for production — by design it is a simplified, non-constant-time, unaudited teaching tool, not the official spec implementation.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-scloud-vault](https://systemslibrarian.github.io/crypto-lab-scloud-vault/)**

The demo is organized into twelve sections ordered easiest to deepest, from a plain-English "what is a KEM" explanation through the LWE core (`b = A·s + e mod q`), a ternary-secret visualizer, BW₃₂ lattice encode/decode with a measurable error-correction radius, Scloud+-inspired key generation and an Encaps/Decaps round trip across three teaching presets with re-encryption check and tamper/implicit-rejection, to-scale comparisons against FrodoKEM and ML-KEM with a computed structured-vs-unstructured matrix panel, a balanced unstructured-vs-structured analysis, live in-browser timing against published cycle counts, a transparency/review section, and primary-source references — no math background needed to start.

## What Can Go Wrong

- **Confusing demo sizes with spec sizes** — the demo's full `n×32` matrices use simplified geometry and encoding, so their byte lengths are not official Scloud+ sizes; only the sourced spec sizes shown alongside reflect the proposal.
- **Treating the implementation as constant-time** — it is not; a real KEM must avoid secret-dependent timing in sampling, decoding, and the FO comparison to resist side-channel attacks. The confirmed NGCC round-1 finding kem-35-1 (secret-dependent timing in the submitted code's re-encryption sampler) is a live example.
- **Decryption failures** — LWE KEMs have a non-zero decryption-failure rate; parameters must bound it low enough that an attacker cannot exploit failures to recover the secret.
- **Skipping the FO transform** — the raw LWE PKE is only CPA-secure; the proposal uses an FO-style transform and analyzes IND-CCA security under its stated assumptions. The browser exercise illustrates the check.
- **Less public cryptanalysis than ML-KEM** — Scloud+ is a newer, less-scrutinized proposal; the conservative case for unstructured lattices is a bet on assumptions, not a proof that structured lattices are broken.

## Real-World Usage

- **Post-quantum key establishment** — lattice-based KEMs are the leading approach for replacing classical (RSA/ECDH) key exchange against "harvest-now, decrypt-later" adversaries.
- **Hybrid TLS** — An individual [TLS Internet-Draft](https://www.ietf.org/archive/id/draft-wang-tls-hybrid-ecdh-scloud-02.html) proposes combining Scloud+ with classical ECDHE.
- **Conservative / unstructured-lattice deployments** — FrodoKEM-style unstructured-LWE KEMs are chosen by risk-averse deployments that prefer fewer algebraic-structure assumptions over speed and size.
- **Standardization track** — Scloud+ was presented at SSR 2024. The subsequent NGCC submission has different parameters, as explained in the individual [SSH draft](https://datatracker.ietf.org/doc/draft-prabel-ssh-scloudplus-kex/). The separate individual TLS draft first appeared on December 31, 2025. ML-KEM came from the [NIST PQC process](https://csrc.nist.gov/projects/post-quantum-cryptography/post-quantum-cryptography-standardization) and is standardized in FIPS 203.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-scloud-vault
cd crypto-lab-scloud-vault
npm install
npm run dev
```

## Tests

The hand-rolled crypto is covered by unit tests (Vitest):

```bash
npm test        # crypto unit tests (Keccak KATs, BW₃₂, sampling, KEM round-trip)
npm run test:a11y   # WCAG 2 A/AA accessibility gate (Playwright)
```

- **Keccak** is pinned to the published **FIPS-202 known-answer vectors** for SHA3-256/512 and SHAKE-128/256 (a wrong rotation offset or round constant would still look random but fail these).
- **BW₃₂** is checked for noiseless round-trip on all 32 symbols, its error-correction radius, and the signed-peak decode property.
- **Sampling** is checked for exact ternary Hamming weight and centered-binomial range/shape.
- **KEM** is checked for KeyGen → Encaps → Decaps agreement (including the Scloud+-128-inspired teaching preset), that decapsulation reads the *actual* ciphertext, and that the FO transform performs **implicit rejection** on tampered ciphertexts.
- **Structure panel** is checked against the mathematics: each toy block times a vector equals schoolbook multiplication in Z_q[X]/(X^n+1) (including X·X^(n−1) = −1, at n = 8 and at ML-KEM's n = 256), the drawn Scloud+ corner equals the KEM's own `generateMatrixA` for the displayed seed, and each check is run against a broken implementation (cyclic instead of negacyclic, a circulant stand-in for A, a hardcoded share count) to show it fails.

## What You'll See

Sections are ordered easiest → deepest; no math background needed to start.

| # | Section | Focus |
|---|---------|-------|
| 1 | The Big Picture (Plain English) | What a KEM is, the "safe" analogy, honest Scloud+ vs ML-KEM Q&A — no math |
| 2 | Guided Walkthrough | Click through one full KeyGen → Encaps → Decaps → FO check on toy params (n = 16) |
| 3 | The LWE Core | Interactive toy demo of `b = A·s + e mod q` |
| 4 | Ternary Secret Visualizer | Fisher-Yates shuffle generating weight-n/2 ternary vectors |
| 5 | BW₃₂ Lattice Coding | Encode / decode with noise and a measurable error-correction radius |
| 6 | Key Generation | Scloud+-inspired keygen; demo vs published reference sizes |
| 7 | Encaps, Decaps & the FO Transform | Computed teaching round trip with re-encryption check and implicit rejection |
| 8 | Scloud+ vs FrodoKEM vs ML-KEM | To-scale size bar charts; a computed panel comparing a corner of this lab's own matrix A with a toy negacyclic module matrix, where picking a cell outlines every cell set by the same random number |
| 9 | Is the Conservative Bet Crazy? | Balanced analysis of unstructured vs structured lattices |
| 10 | Performance | Live in-browser timing + real published cycle counts vs FrodoKEM |
| 11 | Transparency & Review | How much public scrutiny Scloud+ vs ML-KEM has had, why it matters, and the NGCC round-1 findings against the Scloud+ submission |
| 12 | References & Further Reading | Primary sources for every claim |

## Accuracy notes

- The size charts and performance discussion use the cited Scloud+ paper and its FrodoKEM comparison. Scloud+ decapsulation-key byte counts come from the individual TLS draft -02, §3.4 Table 1. The paper’s estimated security and failure rates apply to its parameter sets. The later NGCC version and the browser code have separate parameter and encoding choices.
- The structure panel's toy module matrix keeps ML-KEM's modulus (3329) and ring rule (X^n = −1) with n = 8 so the pattern is visible, and samples plain coefficients; ML-KEM itself samples each matrix entry in the NTT domain from the seed and entry indices. The left matrix is this lab's own A, expanded with SHAKE-128 where the paper uses AES-128-CTR.
- The structured-vs-unstructured discussion cites the actual Ideal-SVP cryptanalysis line (Biasse–Song 2016; Cramer–Ducas–Wesolowski 2017/2021; Ducas–Plançon–Wesolowski 2019) and recent module-lattice work (Ducas et al. 2025), and explains, with balance, why the conservative choice is rational without claiming ML-KEM is broken.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Scloud+ construction publication.** Anyu Wang et al. Scloud+: An Efficient LWE-Based KEM Without Ring/Module Structure. Security Standardisation Research (SSR 2024), published 2025, pp. 147–174. [doi:10.1007/978-3-031-87541-0_7](https://doi.org/10.1007/978-3-031-87541-0_7). The proceedings edition corresponding to the report named by the lab. Later submissions and this teaching implementation are separately scoped.
- **FrodoKEM, the unstructured-LWE comparison KEM.** Lewis Glabush, Patrick Longa, Michael Naehrig, Chris Peikert, Douglas Stebila and Fernando Virdia. FrodoKEM: A CCA-Secure Learning With Errors Key Encapsulation Mechanism. IACR Communications in Cryptology 2(3), 2025. [doi:10.62056/ayivom2hd](https://doi.org/10.62056/ayivom2hd). Describes FrodoKEM, a conservative KEM family built on generic, unstructured lattices as an alternative to structured schemes such as ML-KEM, which reaches IND-CCA security through a variant of the Fujisaki-Okamoto transform: the scheme that the BW₃₂ explainer and the Scloud+ vs FrodoKEM vs ML-KEM exhibit measure Scloud+ against.
- **Fujisaki–Okamoto conversion background.** Eiichiro Fujisaki, Tatsuaki Okamoto. Secure Integration of Asymmetric and Symmetric Encryption Schemes. Journal of Cryptology 26, pp. 80–101, 2013. [doi:10.1007/s00145-011-9114-1](https://doi.org/10.1007/s00145-011-9114-1). The journal treatment of the Fujisaki–Okamoto conversion supplies background for the KEM’s stated FO-style design. The Scloud+ specification separately fixes its hashes, encodings and implicit-rejection details; this paper alone is not a proof of the teaching adaptation.
- **Decryption-failure attacks on lattice KEMs.** Jan-Pieter D'Anvers, Qian Guo, Thomas Johansson, Alexander Nilsson, Frederik Vercauteren and Ingrid Verbauwhede. Decryption Failure Attacks on IND-CCA Secure Lattice-Based Schemes. Public-Key Cryptography (PKC), 2019, pp. 565–598. [doi:10.1007/978-3-030-17259-6_19](https://doi.org/10.1007/978-3-030-17259-6_19). Turns decryption failures into key-recovery attacks on lattice-based schemes that are secure against chosen-ciphertext attacks: the attack behind the BW₃₂ explainer's warning that the failure rate must be astronomically small, where the noise slider pushes the error past the correction radius and the decoding fails.
- **Meet-in-the-middle attack on ternary LWE keys.** Alexander May. How to Meet Ternary LWE Keys. Advances in Cryptology (CRYPTO), 2021, pp. 701–731. [doi:10.1007/978-3-030-84245-1_24](https://doi.org/10.1007/978-3-030-84245-1_24). A meet-in-the-middle key search aimed at LWE secrets with ternary entries, the attack the Ternary Secret Visualizer cites when it explains why ternary secrets are not a free lunch and why Scloud+ fixes their weight at n/2 rather than making them sparser.
- **Timing attack on Fujisaki-Okamoto decapsulation.** Qian Guo, Thomas Johansson and Alexander Nilsson. A Key-Recovery Timing Attack on Post-quantum Primitives Using the Fujisaki-Okamoto Transformation and Its Application on FrodoKEM. Advances in Cryptology (CRYPTO), 2020, pp. 359–386. [doi:10.1007/978-3-030-56880-1_13](https://doi.org/10.1007/978-3-030-56880-1_13). A key-recovery timing attack on post-quantum schemes that use the Fujisaki-Okamoto transformation, applied to FrodoKEM: why a real implementation must run the re-encryption check of the Encapsulation, Decapsulation & the FO Transform exhibit in constant time, which this browser code does not claim, and background for the timing finding kem-35-1 under Transparency & Review.
- **SHA-3 and SHAKE functions.** National Institute of Standards and Technology (US). SHA-3 Standard: Permutation-Based Hash and Extendable-Output Functions. FIPS 202, 2015. [doi:10.6028/NIST.FIPS.202](https://doi.org/10.6028/NIST.FIPS.202). Defining standard for the hash and extendable-output functions used by the implementation.
- **ML-KEM comparison specification.** National Institute of Standards and Technology (US). Module-Lattice-Based Key-Encapsulation Mechanism Standard. FIPS 203, NIST, 2024. [doi:10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203). The defining ML-KEM standard for the existing structured-versus-unstructured KEM comparison. ML-KEM is the comparison construction, not the Scloud+ algorithm implemented here.

<!-- END GENERATED FURTHER READING -->

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Frodo Vault](https://systemslibrarian.github.io/crypto-lab-frodo-vault/)
- [Kyber Vault](https://systemslibrarian.github.io/crypto-lab-kyber-vault/)
- [HQC Vault](https://systemslibrarian.github.io/crypto-lab-hqc-vault/)
- [McEliece Gate](https://systemslibrarian.github.io/crypto-lab-mceliece-gate/)
- [PQ Families](https://systemslibrarian.github.io/crypto-lab-pq-families/)

<!-- END GENERATED RELATED DEMOS -->

Also in Frodo Vault: the [MAMBA-Frost panels](https://systemslibrarian.github.io/crypto-lab-frodo-vault/#frost-error-panel), a third plain-LWE KEM whose error comes from public dithered quantization instead of sampled noise, shown beside Frodo's sampled-error histogram; and the [MAMBA-Frost conformance check](https://systemslibrarian.github.io/crypto-lab-frodo-vault/#frost-conformance), which runs the NGCC kem-20 submission's own code in the browser and compares it with the official test vectors and the authors' deployment builds.

The page and these two lists share `src/reading.json` and `src/related.json`. Run `npm run reading:write` in the application directory after editing either; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

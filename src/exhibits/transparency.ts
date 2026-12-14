/**
 * Exhibit: Transparency & Review
 * A neutral, beginner-friendly look at how much public cryptanalysis and
 * independent review each scheme has had. The goal is to teach WHY openness and
 * scrutiny matter — not to alarm.
 */

export function renderTransparency(container: HTMLElement): void {
  container.innerHTML = `
    <p>A cryptographic scheme isn't trusted because it looks clever — it's trusted because <strong>many
       independent experts have tried hard to break it and failed</strong>, in the open, for a long
       time. This is the principle of <em>public scrutiny</em>, and it's where Scloud+ and ML-KEM
       differ the most today.</p>

    <div class="callout">
      <span class="callout-title">The core idea (Kerckhoffs's principle)</span>
      Security must rest on the secret <em>key</em>, never on keeping the <em>algorithm</em> secret.
      So algorithms are published, and the whole world is invited to attack them. Surviving that is
      the real evidence of security. "No one I asked could break it" is far weaker than "thousands
      tried in the open for years and couldn't."
    </div>

    <h3>How much review has each had?</h3>
    <div class="scrutiny-grid">
      <div class="scrutiny-card mlkem">
        <h3>ML-KEM (Kyber)</h3>
        <div class="sub">NIST FIPS 203 — standardized 2024</div>
        ${reviewFact('Public process', 'NIST PQC: 2016–2024')}
        ${reviewFact('Independent analysis', 'multi-round public record')}
        ${reviewFact('Standards-body review', '3 public rounds + FIPS 203')}
        <ul>
          <li>Came through the multi-year, fully public NIST PQC competition (2016–2024).</li>
          <li>Three open rounds; every candidate attacked by teams worldwide.</li>
          <li>Parameters were revised in response to public cryptanalysis.</li>
          <li>Now a US federal standard, widely implemented and audited.</li>
        </ul>
      </div>
      <div class="scrutiny-card scloud">
        <h3>Scloud+</h3>
        <div class="sub">SSR 2024 · Individual TLS draft (first posted December 2025)</div>
        ${reviewFact('Public process', 'published in 2024')}
        ${reviewFact('Independent analysis', 'limited; examples linked below')}
        ${reviewFact('Evaluation and integration', 'NGCC candidate and individual protocol drafts')}
        <ul>
          <li>Published as a research paper with a full security analysis <em>by its authors</em>.</li>
          <li>Has an individual IETF draft for hybrid TLS 1.3 — explicitly <em>not</em> endorsed by
              the IETF and with no formal standing yet.</li>
          <li>Builds on well-studied ingredients (unstructured LWE, FO, Barnes-Wall codes)…</li>
          <li>…but the specific construction has had limited <em>independent</em> review so far.</li>
          <li>Independent review <em>has begun</em>: a 2025 correlation-power-analysis side-channel
              attack (Bai et al.) already recovers keys from unprotected Scloud+ implementations — not
              a break of the math, but a normal early result and a reminder it needs side-channel
              countermeasures like every PQC scheme.</li>
        </ul>
      </div>
    </div>

    <div class="callout warn" id="ngcc-status">
      <span class="callout-title">NGCC public review of Scloud+ (status as of December 12, 2026)</span>
      Scloud+ is a first-round candidate (<code>kem-35</code>) in China's Next-generation Commercial Cryptographic
      Algorithms program (NGCC). The public evaluation tracker lists three findings against its
      round-1 submission:
      <ul style="margin:0.4rem 0 0.4rem 1.2rem">
        <li><strong><code>kem-35-1</code> · High · confirmed side channel.</strong> In decapsulation, the time the
            re-encryption step spends in its rejection sampler depends on the decrypted message. Timing
            measurements on x86-64 AVX2 code at the 256-bit level recovered 12,743 of 13,024 secret
            coefficients (97.8%) in about 26.4 minutes. Full key recovery was not demonstrated. The
            256-, 384- and 512-bit sets use this sampler; the 128- and 192-bit sets do not. The
            submitters confirmed the leak and proposed an oblivious sampler, but no revised code has
            been reported.</li>
        <li><strong><code>kem-35-2</code> · Medium · confirmed implementation flaw.</strong> If one SM3 hash
            allocation fails, key generation can return a fixed, computable key pair, and
            encapsulation or decapsulation a predictable shared secret. The AES and SHAKE builds are
            not affected.</li>
        <li><strong><code>kem-35-3</code> · Medium · proof gap, no attack shown.</strong> Without its Gaussian and
            independence steps, the specification's bound no longer certifies the 2<sup>−512</sup>
            decryption-failure target for Scloud+-512.</li>
      </ul>
      None of these breaks the LWE problem. They concern the NGCC submission, whose parameter sets
      differ from the SSR 2024 version this lab teaches, and this lab's own code is not constant-time
      either (see the Reality Check).
    </div>

    <div class="callout good">
      <span class="callout-title">This is normal — not a red flag</span>
      <strong>Every</strong> trusted algorithm started here. ML-KEM was once brand-new and unproven
      too. New ≠ weak; it means <em>not yet thoroughly tested by the community</em>. The healthy
      response is more open analysis over time, which is exactly the process Scloud+ is entering.
    </div>

    <h3>What ML-KEM's open process looked like</h3>
    <div class="timeline">
      <div class="timeline-item"><span class="timeline-year">2016</span><span class="timeline-text">NIST opens the public Post-Quantum Cryptography competition; anyone may submit and anyone may attack.</span></div>
      <div class="timeline-item"><span class="timeline-year">2017–22</span><span class="timeline-text">Three open rounds. Candidates broken or weakened by public cryptanalysis are dropped or revised.</span></div>
      <div class="timeline-item"><span class="timeline-year">2022</span><span class="timeline-text">Kyber selected for standardization after surviving years of scrutiny.</span></div>
      <div class="timeline-item"><span class="timeline-year">2024</span><span class="timeline-text">Published as ML-KEM in FIPS 203 — a finalized standard.</span></div>
    </div>

    <h3>Why scrutiny matters (a concrete example)</h3>
    <p>Public analysis genuinely changes what we believe is hard. For structured lattices, open
       research uncovered quantum algorithms that find short vectors in <em>ideal</em> lattices
       faster than in general ones — Biasse–Song (2016); Cramer–Ducas–Wesolowski (2017, 2021);
       Ducas–Plançon–Wesolowski (2019). That body of work didn't break ML-KEM, but it's precisely
       <em>why</em> conservative designs like Scloud+ and FrodoKEM avoid that structure. None of that
       insight would exist without open scrutiny — and Scloud+ has simply had far less of it so far.</p>
    <p>Scrutiny also keeps the <em>numbers</em> honest. Concrete attack estimates for every lattice
       scheme are a moving target: e.g. Ducas–Pulles (2023) showed a faster "dual-sieve" attack rests
       on shaky assumptions, so Scloud+ deliberately bases its security on the more conservative
       conventional attack and keeps an ~8-bit safety margin. That's the open process working — and
       it's the kind of independent checking Scloud+ still needs more of.</p>

    <div class="callout">
      <span class="callout-title">Scrutiny has teeth — it really does break things</span>
      This isn't hypothetical. Multiple early post-quantum candidates were broken within months of
      publication once experts looked closely: the DRS lattice-signature scheme (a NIST round-1 entry)
      fell to a learning attack, and the AJPS Mersenne-based cryptosystem was cut down by lattice and
      meet-in-the-middle attacks. That's the open process working as intended — and it's exactly the
      kind of independent stress-testing Scloud+ has had comparatively little of so far. It says
      nothing bad about Scloud+; it just means the evidence isn't in yet.
    </div>

    <div class="takeaway">
      <span class="callout-title">Takeaway for learners</span>
      <p>Judge a scheme by three things: the <strong>assumption</strong> it rests on, the
         <strong>proof</strong> connecting the scheme to that assumption, and the <strong>amount of
         open scrutiny</strong> it has survived. Scloud+ makes a conservative assumption and has a
         reasonable proof — but it's early on scrutiny. ML-KEM makes a slightly bolder assumption and
         has been scrutinized enormously. Understanding that trade-off is the real lesson.</p>
    </div>
  `;
}

function reviewFact(label: string, value: string): string {
  return `<div class="scrutiny-fact">
    <span>${label}</span><strong>${value}</strong>
  </div>`;
}

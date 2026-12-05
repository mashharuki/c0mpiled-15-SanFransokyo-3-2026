use std::hash::sha256_compression;

fn main(
    weights: pub [u16; 6],
    context: pub Field,
    signals: [bool; 3],
    salt: [u8; 16],
) -> pub [Field; 3] {
    // Each learned contribution is shifted by 32768 to use unsigned weights.
    let mut score: u32 = 0;
    for i in 0..3 {
        let selected = if signals[i] { weights[2 * i + 1] } else { weights[2 * i] };
        score = score + selected as u32;
    }
    let risk: Field = if score > 98304 { 1 } else { 0 };

    // SHA-256 of context (30 bytes), salt (16 bytes), and three binary bytes.
    // The 49-byte input plus SHA-256 padding fits exactly one block.
    let context_bytes = context.to_be_bytes::<30>();
    let mut bytes = [0 as u8; 64];
    for i in 0..30 {
        bytes[i] = context_bytes[i];
    }
    for i in 0..16 {
        bytes[30 + i] = salt[i];
    }
    for i in 0..3 {
        bytes[46 + i] = if signals[i] { 1 } else { 0 };
    }
    bytes[49] = 128;
    bytes[62] = 1;
    bytes[63] = 136;

    let mut block = [0 as u32; 16];
    for i in 0..16 {
        let offset = 4 * i;
        block[i] = ((bytes[offset] as u32) << 24)
            | ((bytes[offset + 1] as u32) << 16)
            | ((bytes[offset + 2] as u32) << 8)
            | (bytes[offset + 3] as u32);
    }
    let initial: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    let words = sha256_compression(block, initial);
    let mut upper: Field = 0;
    let mut lower: Field = 0;
    for i in 0..4 {
        upper = upper * 4294967296 + words[i] as Field;
        lower = lower * 4294967296 + words[i + 4] as Field;
    }

    [risk, upper, lower]
}

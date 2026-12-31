//! What the large model is told was said before, in its own numbers for the
//! words. Commands are full of English names between short words, and it
//! takes the whole for English: "Paint aç, ev çiz" became "Paint H&F Cheese".
//! These set the language and how the names are written. Each begins as people
//! greet each other: after the name it wrote "ne ber" for "naber" otherwise.

/// "Phoenix, naber? Napıyorsun, iyi misin? Phoenix, saat kaç? Paint'i aç, ev
/// çiz. Chrome'u aç. Spotify'da müzik aç. Not defterini kapat."
const TURKISH: &[i64] = &[
    18383, 11, 1667, 607, 30, 18287, 17520, 11, 16173, 32333, 30, 18383, 11, 23369, 23916, 30,
    34865, 6, 72, 12930, 11, 1073, 1844, 590, 13, 15327, 6, 84, 12930, 13, 29036, 1116, 64, 275,
    10920, 12930, 13, 1726, 368, 828, 3812, 13816, 267, 13,
];
/// "Phoenix, what time is it? Open Paint and draw a house. Go to YouTube in
/// Chrome. Play music on Spotify." Greetings it knows without being told.
const ENGLISH: &[i64] = &[
    18383, 11, 437, 565, 307, 309, 30, 7238, 34865, 293, 2642, 257, 1782, 13, 1037, 281, 3088, 294,
    15327, 13, 5506, 1318, 322, 29036, 13,
];
/// "Phoenix，播放音乐。打开计算器。现在几点？切换到 Opus。" It writes the
/// name worse after a greeting.
const CHINESE: &[i64] = &[
    18383, 171, 120, 234, 49993, 12744, 18034, 44365, 1543, 12467, 18937, 7422, 94, 19497, 34386,
    1543, 25040, 6336, 254, 12579, 171, 120, 253, 23632, 26075, 95, 4511, 12011, 301, 1543,
];
/// "Phoenix, na, wie geht's? Öffne Paint. Was machst du gerade?"
const GERMAN: &[i64] = &[
    18383, 11, 1667, 11, 3355, 7095, 311, 30, 9158, 602, 716, 34865, 13, 3027, 43350, 1581, 12117,
    30,
];
/// "Phoenix, ça va ? Ouvre Paint. Tu fais quoi ?"
const FRENCH: &[i64] = &[
    18383, 11, 2788, 2773, 2506, 11710, 34869, 34865, 13, 7836, 12153, 11714, 2506,
];
/// "Phoenix, apa kabar? Buka Paint. Lagi apa?"
const INDONESIAN: &[i64] = &[
    18383, 11, 15951, 27835, 289, 30, 4078, 2330, 34865, 13, 24886, 72, 15951, 30,
];
/// "Phoenix、元気？Paintを開いて。何してる？"
const JAPANESE: &[i64] = &[
    18383, 1231, 14812, 25870, 171, 120, 253, 18968, 686, 5998, 8949, 18549, 1543, 11906, 8822,
    4895, 171, 120, 253,
];
/// "Phoenix, 잘 지내? Paint 열어 줘. 뭐 해?"
const KOREAN: &[i64] = &[
    18383, 11, 6644, 12205, 22485, 30, 34865, 40039, 25982, 41926, 13, 7034, 11683, 30,
];
/// "Phoenix, tudo bem? Abra o Paint. O que você está fazendo?"
const PORTUGUESE: &[i64] = &[
    18383, 11, 9379, 7577, 30, 31717, 64, 277, 34865, 13, 422, 631, 2723, 3192, 20741, 30,
];
/// "Phoenix, как дела? Открой Paint. Что делаешь?"
const RUSSIAN: &[i64] = &[
    18383, 11, 3014, 46157, 30, 18611, 22274, 1700, 34865, 13, 13169, 46157, 7815, 30,
];
/// "Phoenix,"
const OTHERS: &[i64] = &[18383, 11];

pub fn said_before(language: &str) -> &'static [i64] {
    match language {
        "tr" => TURKISH,
        "en" => ENGLISH,
        "zh" => CHINESE,
        "de" => GERMAN,
        "fr" => FRENCH,
        "id" => INDONESIAN,
        "ja" => JAPANESE,
        "ko" => KOREAN,
        "pt" => PORTUGUESE,
        "ru" => RUSSIAN,
        _ => OTHERS,
    }
}

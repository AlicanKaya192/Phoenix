//! A second look at what was said too fast to be sure of. Who speaks fast
//! swallows sounds, and the models learned from people who take their time: of
//! words said almost twice as fast they wrote a third wrong, and a tenth once
//! the same sound was slowed down.

use crate::made_up::{is_echo, is_no_wish};
use crate::reader::RATE;
use std::f32::consts::TAU;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

/// The mean logarithm of how likely each word was. Below it the words are
/// wrong more often than not; what is clear stays above it and takes no longer.
const UNSURE: f32 = -0.2;
const SLOWER: f32 = 1.25;
/// Where the first look took longer, the user would wait too long for another.
const PATIENCE: Duration = Duration::from_millis(1_500);
/// The models look at no more than thirty seconds.
const LONGEST: usize = 24 * RATE;

/// Pieces of 30 milliseconds are laid one over the other by half, and each
/// is taken from where it goes on best within ten to either side.
const PIECE: usize = 480;
const STEP: usize = PIECE / 2;
const LOOKS_AROUND: usize = 160;

/// What was said, by `hear`, which gives the words and how certain it was of
/// them. Where it was not, it hears the same once more and slower. Nothing
/// where it still could be no more than a noise. `told` is what the model was
/// told was said before, which it writes for a noise as well.
pub fn hear_well<E>(
    sound: &[i16],
    told: &str,
    stop: &AtomicBool,
    mut hear: impl FnMut(&[i16]) -> Result<(String, f32), E>,
) -> Result<String, E> {
    let began = Instant::now();
    let (said, certainty) = hear(sound)?;
    // Nothing at all was a noise, and slower it is one still.
    let is_clear = said.is_empty() || certainty > UNSURE;
    let is_slow = began.elapsed() > PATIENCE;
    if is_clear || is_slow || sound.len() > LONGEST || stop.load(Ordering::Relaxed) {
        return Ok(wish(said, certainty, told));
    }
    let (again, now) = hear(&slowed(sound))?;
    let is_better = !again.is_empty() && now > certainty && !stop.load(Ordering::Relaxed);
    Ok(if is_better {
        wish(again, now, told)
    } else {
        wish(said, certainty, told)
    })
}

fn wish(said: String, certainty: f32, told: &str) -> String {
    if is_no_wish(&said, certainty) || is_echo(&said, certainty, told) {
        String::new()
    } else {
        said
    }
}

/// The same sound over a longer time, no lower than it was.
fn slowed(sound: &[i16]) -> Vec<i16> {
    let sound: Vec<f32> = sound.iter().map(|it| f32::from(*it)).collect();
    let mut out = vec![0.0; (sound.len() as f32 * SLOWER) as usize + PIECE];
    let mut goes_on_at = 0;
    for number in 0.. {
        let at = (number as f32 * STEP as f32 / SLOWER) as usize;
        if at + LOOKS_AROUND + PIECE + STEP > sound.len() {
            break;
        }
        let from = if number == 0 {
            0
        } else {
            most_alike(&sound, goes_on_at, at)
        };
        for (at, it) in sound[from..from + PIECE].iter().enumerate() {
            let share = 0.5 - 0.5 * (TAU * at as f32 / PIECE as f32).cos();
            out[number * STEP + at] += it * share;
        }
        goes_on_at = from + STEP;
    }
    out.into_iter().map(|it| it as i16).collect()
}

/// Where, close to `around`, it sounds most like at `wanted`.
fn most_alike(sound: &[f32], wanted: usize, around: usize) -> usize {
    let wanted = &sound[wanted..wanted + STEP];
    let alike = |from: usize| {
        let here = &sound[from..from + STEP];
        let (mut both, mut own) = (0.0, 1.0);
        for (it, other) in here.iter().zip(wanted).step_by(2) {
            both += it * other;
            own += it * it;
        }
        both / f32::sqrt(own)
    };
    (around.saturating_sub(LOOKS_AROUND)..around + LOOKS_AROUND)
        .map(|from| (from, alike(from)))
        .max_by(|(_, a), (_, b)| a.total_cmp(b))
        .map_or(around, |(from, _)| from)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tone(samples: usize) -> Vec<i16> {
        (0..samples)
            .map(|at| ((TAU * 200.0 * at as f32 / RATE as f32).sin() * 8_000.0) as i16)
            .collect()
    }

    fn times_through_zero(sound: &[i16]) -> usize {
        sound
            .windows(2)
            .filter(|two| two[0] < 0 && two[1] >= 0)
            .count()
    }

    #[test]
    fn slowed_sound_lasts_longer_and_is_no_lower() {
        let slow = slowed(&tone(RATE));
        assert!(slow.len() > RATE * 12 / 10);
        // A second out of its middle has as many waves as before.
        let waves = times_through_zero(&slow[2_000..2_000 + RATE]);
        assert!((195..=205).contains(&waves), "{waves}");
        let loudest = slow[2_000..RATE].iter().max().expect("a sound");
        assert!((7_000..=9_000).contains(loudest), "{loudest}");
        for short in [0, 10, PIECE, 1_000] {
            slowed(&tone(short));
        }
    }

    /// Hears `first`, then `second`; what came of it, and how often it heard.
    fn heard(first: (&str, f32), second: (&str, f32), length: usize) -> (String, usize) {
        let mut times = 0;
        let said = hear_well(
            &tone(length),
            "Phoenix, naber? Müzik aç.",
            &AtomicBool::new(false),
            |_| {
                times += 1;
                let (said, certainty) = if times == 1 { first } else { second };
                Ok::<_, ()>((said.to_owned(), certainty))
            },
        );
        (said.expect("heard"), times)
    }

    #[test]
    fn only_what_was_not_clear_is_heard_again() {
        let clear = ("Saat kaç?", -0.05);
        let unclear = ("Ne ber?", -0.5);
        let naber = ("Naber?", -0.1);
        assert_eq!(heard(clear, naber, RATE), ("Saat kaç?".to_owned(), 1));
        assert_eq!(heard(unclear, naber, RATE), ("Naber?".to_owned(), 2));
        // It got no better, or there was nobody.
        assert_eq!(heard(unclear, ("Ne", -0.9), RATE).0, "Ne ber?");
        assert_eq!(heard(unclear, ("", 0.0), RATE).0, "Ne ber?");
        assert_eq!(heard(("", 0.0), naber, RATE), (String::new(), 1));
        // A noise is one the second time as well.
        assert_eq!(
            heard(("네.", -0.95), ("네.", -0.8), RATE),
            (String::new(), 2)
        );
        assert_eq!(heard(("Müzik aç", -0.7), ("Müzik aç.", -0.4), RATE).0, "");
        assert_eq!(heard(("Naver?", -0.5), naber, RATE).0, "Naber?");
        // Slower it would be longer than the model looks at.
        assert_eq!(heard(unclear, naber, LONGEST + 1).1, 1);
    }

    #[test]
    fn what_nobody_wants_to_know_any_more_is_not_heard_again() {
        let stop = AtomicBool::new(true);
        let mut times = 0;
        let said = hear_well(&tone(RATE), "", &stop, |_| {
            times += 1;
            Ok::<_, ()>(("Ne ber?".to_owned(), -0.5))
        });
        assert_eq!((said, times), (Ok("Ne ber?".to_owned()), 1));
    }
}

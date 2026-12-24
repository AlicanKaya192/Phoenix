//! Takes the deep rumble of fans, desks and steps out of the sound. Nobody
//! hears it, but a microphone gives it louder than speech from across a room.

const RATE: f32 = 16_000.0;
/// Below the lowest voices only.
const LOWEST: f32 = 110.0;

/// Two filters in a row, each falling by twelve decibels an octave.
#[derive(Debug)]
pub struct Rumble([Step; 2]);

#[derive(Debug, Clone, Copy)]
struct Step {
    /// How strongly the sample before and the one before that count.
    back: [f32; 2],
    gain: f32,
    before: [f32; 2],
    given: [f32; 2],
}

impl Step {
    /// A Butterworth filter of the second order.
    fn new() -> Self {
        let turn = (std::f32::consts::PI * LOWEST / RATE).tan();
        let whole = 1.0 + std::f32::consts::SQRT_2 * turn + turn * turn;
        Self {
            back: [
                2.0 * (turn * turn - 1.0) / whole,
                (1.0 - std::f32::consts::SQRT_2 * turn + turn * turn) / whole,
            ],
            gain: 1.0 / whole,
            before: [0.0; 2],
            given: [0.0; 2],
        }
    }

    fn pass(&mut self, sample: f32) -> f32 {
        let [one, two] = self.before;
        let given = self.gain * (sample - 2.0 * one + two)
            - self.back[0] * self.given[0]
            - self.back[1] * self.given[1];
        self.before = [sample, one];
        self.given = [given, self.given[0]];
        given
    }
}

impl Default for Rumble {
    fn default() -> Self {
        Self([Step::new(); 2])
    }
}

impl Rumble {
    pub fn without(&mut self, block: &[i16]) -> Vec<i16> {
        block
            .iter()
            .map(|sample| {
                let passed = self
                    .0
                    .iter_mut()
                    .fold(f32::from(*sample), |sample, step| step.pass(sample));
                passed.round() as i16
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn loudness_after(tone: f32) -> f32 {
        let sound: Vec<i16> = (0..16_000)
            .map(|at| (3_000.0 * (std::f32::consts::TAU * tone * at as f32 / RATE).sin()) as i16)
            .collect();
        let mut rumble = Rumble::default();
        let passed: Vec<i16> = sound
            .chunks(320)
            .flat_map(|block| rumble.without(block))
            .collect();
        let settled = &passed[8_000..];
        let power: f32 = settled.iter().map(|it| f32::from(*it).powi(2)).sum();
        (power / settled.len() as f32).sqrt() / (3_000.0 / std::f32::consts::SQRT_2)
    }

    #[test]
    fn rumble_is_gone_and_voices_stay() {
        assert!(loudness_after(0.0) < 0.01);
        assert!(loudness_after(30.0) < 0.01);
        assert!(loudness_after(50.0) < 0.06);
        for voice in [180.0, 400.0, 3_000.0] {
            let left = loudness_after(voice);
            assert!((0.85..1.05).contains(&left), "{voice}: {left}");
        }
    }
}

//! The user's loudspeaker.
#![allow(unsafe_code)]

use std::io;
use std::ptr;
use std::thread;
use std::time::Duration;
use windows_sys::Win32::Media::Audio::{
    CALLBACK_NULL, HWAVEOUT, WAVE_FORMAT_PCM, WAVE_MAPPER, WAVEFORMATEX, WAVEHDR, WHDR_DONE,
    waveOutClose, waveOutOpen, waveOutPause, waveOutPrepareHeader, waveOutReset, waveOutRestart,
    waveOutUnprepareHeader, waveOutWrite,
};

const BYTES: u16 = 2;
const LOOK_EVERY: Duration = Duration::from_millis(10);
const HEADER_SIZE: u32 = size_of::<WAVEHDR>() as u32;

/// What is to become of a sound that is played.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Wish {
    GoOn,
    /// It stops where it is, and may go on from there.
    Hold,
    /// Nobody wants to hear it any more.
    End,
}

/// The one the user has set as theirs when it is opened.
pub struct Speaker {
    it: HWAVEOUT,
    rate: usize,
}

impl Speaker {
    /// For sounds of so many samples a second.
    pub fn open(rate: usize) -> io::Result<Self> {
        let samples = u32::try_from(rate).map_err(|_| io::ErrorKind::InvalidInput)?;
        let format = WAVEFORMATEX {
            wFormatTag: WAVE_FORMAT_PCM as u16,
            nChannels: 1,
            nSamplesPerSec: samples,
            nAvgBytesPerSec: samples * u32::from(BYTES),
            nBlockAlign: BYTES,
            wBitsPerSample: BYTES * 8,
            cbSize: 0,
        };
        let mut speaker = ptr::null_mut();
        // SAFETY: both places are ours and are not kept.
        told(unsafe {
            waveOutOpen(
                &raw mut speaker,
                WAVE_MAPPER,
                &raw const format,
                0,
                0,
                CALLBACK_NULL,
            )
        })?;
        Ok(Self { it: speaker, rate })
    }

    pub fn rate(&self) -> usize {
        self.rate
    }

    /// Returns when all of it was heard, or as soon as `wish` says that nobody
    /// wants to hear it any more.
    pub fn play(&mut self, sound: &[f32], mut wish: impl FnMut() -> Wish) -> io::Result<()> {
        let mut samples: Vec<i16> = sound
            .iter()
            .map(|it| (it.clamp(-1.0, 1.0) * f32::from(i16::MAX)) as i16)
            .collect();
        let mut header = WAVEHDR {
            lpData: samples.as_mut_ptr().cast(),
            dwBufferLength: u32::try_from(size_of_val(samples.as_slice()))
                .map_err(|_| io::ErrorKind::InvalidInput)?,
            dwBytesRecorded: 0,
            dwUser: 0,
            dwFlags: 0,
            dwLoops: 0,
            lpNext: ptr::null_mut(),
            reserved: 0,
        };
        let place = &raw mut header;
        // SAFETY: the header and the samples stay where they are until the
        // system has given them back, which `Unprepare` below waits for.
        unsafe {
            told(waveOutPrepareHeader(self.it, place, HEADER_SIZE))?;
            let written = told(waveOutWrite(self.it, place, HEADER_SIZE));
            let mut is_held = false;
            while written.is_ok()
                && ptr::read_volatile(&raw const (*place).dwFlags) & WHDR_DONE == 0
            {
                match wish() {
                    Wish::End => {
                        waveOutReset(self.it);
                        break;
                    }
                    Wish::Hold if !is_held => {
                        waveOutPause(self.it);
                        is_held = true;
                    }
                    Wish::GoOn if is_held => {
                        waveOutRestart(self.it);
                        is_held = false;
                    }
                    Wish::Hold | Wish::GoOn => {}
                }
                thread::sleep(LOOK_EVERY);
            }
            waveOutUnprepareHeader(self.it, place, HEADER_SIZE);
            written
        }
    }
}

impl Drop for Speaker {
    fn drop(&mut self) {
        // SAFETY: it was opened once, and nothing is played any more.
        unsafe {
            waveOutReset(self.it);
            waveOutClose(self.it);
        }
    }
}

fn told(result: u32) -> io::Result<()> {
    match result {
        0 => Ok(()),
        _ => Err(io::Error::other(format!("the loudspeaker said {result}"))),
    }
}

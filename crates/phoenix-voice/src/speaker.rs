//! The user's loudspeaker.
#![allow(unsafe_code)]

use crate::RATE;
use std::io;
use std::ptr;
use std::thread;
use std::time::Duration;
use windows_sys::Win32::Media::Audio::{
    CALLBACK_NULL, HWAVEOUT, WAVE_FORMAT_PCM, WAVE_MAPPER, WAVEFORMATEX, WAVEHDR, WHDR_DONE,
    waveOutClose, waveOutOpen, waveOutPrepareHeader, waveOutReset, waveOutUnprepareHeader,
    waveOutWrite,
};

const BYTES: u16 = 2;
const LOOK_EVERY: Duration = Duration::from_millis(10);
const HEADER_SIZE: u32 = size_of::<WAVEHDR>() as u32;

/// The one the user has set as theirs when it is opened.
pub struct Speaker(HWAVEOUT);

impl Speaker {
    pub fn open() -> io::Result<Self> {
        let rate = u32::try_from(RATE).expect("a rate is small");
        let format = WAVEFORMATEX {
            wFormatTag: WAVE_FORMAT_PCM as u16,
            nChannels: 1,
            nSamplesPerSec: rate,
            nAvgBytesPerSec: rate * u32::from(BYTES),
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
        Ok(Self(speaker))
    }

    /// Returns when all of it was heard, or as soon as `is_over` says that
    /// nobody wants to hear it any more.
    pub fn play(&mut self, sound: &[f32], is_over: impl Fn() -> bool) -> io::Result<()> {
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
            told(waveOutPrepareHeader(self.0, place, HEADER_SIZE))?;
            let written = told(waveOutWrite(self.0, place, HEADER_SIZE));
            while written.is_ok()
                && ptr::read_volatile(&raw const (*place).dwFlags) & WHDR_DONE == 0
            {
                if is_over() {
                    waveOutReset(self.0);
                    break;
                }
                thread::sleep(LOOK_EVERY);
            }
            waveOutUnprepareHeader(self.0, place, HEADER_SIZE);
            written
        }
    }
}

impl Drop for Speaker {
    fn drop(&mut self) {
        // SAFETY: it was opened once, and nothing is played any more.
        unsafe {
            waveOutReset(self.0);
            waveOutClose(self.0);
        }
    }
}

fn told(result: u32) -> io::Result<()> {
    match result {
        0 => Ok(()),
        _ => Err(io::Error::other(format!("the loudspeaker said {result}"))),
    }
}

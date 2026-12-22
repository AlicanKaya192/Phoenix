//! Graphics cards, asked of the Windows graphics kernel, which every driver
//! reports to; no maker's library is needed.

use super::{from_ticks, size_for_windows};
use crate::usage::GpuReading;
use windows_sys::Wdk::Graphics::Direct3D::{
    D3DKMT_ADAPTERINFO, D3DKMT_ADAPTERREGISTRYINFO, D3DKMT_CLOSEADAPTER, D3DKMT_ENUMADAPTERS2,
    D3DKMT_QUERYADAPTERINFO, D3DKMT_QUERYSTATISTICS, D3DKMT_QUERYSTATISTICS_0,
    D3DKMT_QUERYSTATISTICS_ADAPTER, D3DKMT_QUERYSTATISTICS_NODE, D3DKMT_QUERYSTATISTICS_QUERY_NODE,
    D3DKMT_QUERYSTATISTICS_RESULT, D3DKMTCloseAdapter, D3DKMTEnumAdapters2, D3DKMTQueryAdapterInfo,
    D3DKMTQueryStatistics, KMTQAITYPE_ADAPTERREGISTRYINFO, KMTQAITYPE_ADAPTERTYPE,
    KMTQUERYADAPTERINFOTYPE,
};
use windows_sys::Win32::Foundation::{LUID, STATUS_SUCCESS};

/// What `KMTQAITYPE_ADAPTERTYPE` answers about an adapter, one bit each.
const RENDERS: u32 = 1;
const IS_SOFTWARE: u32 = 1 << 2;
const ONLY_COMPUTES: u32 = 1 << 11;

pub struct Gpus {
    cards: Vec<Card>,
}

struct Card {
    /// Names the adapter until its driver or the system restarts.
    luid: LUID,
    name: String,
    engines: u32,
}

impl Gpus {
    pub fn find() -> Self {
        let cards = adapters().iter().filter_map(Adapter::card).collect();
        Self { cards }
    }

    pub fn read(&mut self) -> Vec<GpuReading> {
        let readings: Vec<GpuReading> = self.cards.iter().filter_map(Card::read).collect();
        if readings.len() < self.cards.len() {
            // A card whose driver was restarted has a new id.
            *self = Self::find();
        }
        readings
    }
}

impl Card {
    fn read(&self) -> Option<GpuReading> {
        let engines = (0..self.engines)
            .map(|engine| {
                #[allow(unsafe_code)]
                // SAFETY: an answer about an engine fills this field.
                let ticks = unsafe {
                    let answer = ask_engine(self.luid, engine)?;
                    answer.NodeInformation.GlobalInformation.RunningTime
                };
                Some(from_ticks(u64::try_from(ticks).ok()?))
            })
            .collect::<Option<_>>()?;
        // The bits are what counts, not the sign.
        let high = u64::from(self.luid.HighPart.cast_unsigned());
        Some(GpuReading {
            id: high << 32 | u64::from(self.luid.LowPart),
            name: self.name.clone(),
            engines,
        })
    }
}

/// An open adapter, closed when it is no longer used.
struct Adapter {
    handle: u32,
    luid: LUID,
}

impl Drop for Adapter {
    fn drop(&mut self) {
        let adapter = D3DKMT_CLOSEADAPTER {
            hAdapter: self.handle,
        };
        #[allow(unsafe_code)]
        // SAFETY: the handle is ours, open, and closed once.
        unsafe {
            D3DKMTCloseAdapter(&raw const adapter);
        }
    }
}

impl Adapter {
    /// `None` for what is not a graphics card: Windows' own software
    /// renderer, displays without one, and chips that only compute.
    fn card(&self) -> Option<Card> {
        let kind: u32 = self.ask(KMTQAITYPE_ADAPTERTYPE, 0)?;
        if kind & (RENDERS | IS_SOFTWARE | ONLY_COMPUTES) != RENDERS {
            return None;
        }
        let names = self.ask(
            KMTQAITYPE_ADAPTERREGISTRYINFO,
            D3DKMT_ADAPTERREGISTRYINFO::default(),
        )?;
        let name: Vec<u16> = names
            .AdapterString
            .into_iter()
            .take_while(|unit| *unit != 0)
            .collect();
        #[allow(unsafe_code)]
        // SAFETY: an answer about the adapter fills this field.
        let engines = unsafe { ask_adapter(self.luid)?.AdapterInformation.NodeCount };
        (!name.is_empty()).then(|| Card {
            luid: self.luid,
            name: String::from_utf16_lossy(&name),
            engines,
        })
    }

    /// `Answer` is the structure that `question` fills.
    fn ask<Answer>(&self, question: KMTQUERYADAPTERINFOTYPE, mut answer: Answer) -> Option<Answer> {
        let mut query = D3DKMT_QUERYADAPTERINFO {
            hAdapter: self.handle,
            Type: question,
            pPrivateDriverData: (&raw mut answer).cast(),
            PrivateDriverDataSize: size_for_windows::<Answer>(),
        };
        #[allow(unsafe_code)]
        // SAFETY: the adapter is open, and the call is told the size of the
        // answer it may write.
        let status = unsafe { D3DKMTQueryAdapterInfo(&raw mut query) };
        (status == STATUS_SUCCESS).then_some(answer)
    }
}

fn adapters() -> Vec<Adapter> {
    let mut list = D3DKMT_ENUMADAPTERS2::default();
    #[allow(unsafe_code)]
    // SAFETY: without a buffer the call only writes how many there may be.
    let counted = unsafe { D3DKMTEnumAdapters2(&raw mut list) };
    if counted != STATUS_SUCCESS {
        return Vec::new();
    }
    let mut found = vec![D3DKMT_ADAPTERINFO::default(); list.NumAdapters as usize];
    list.pAdapters = found.as_mut_ptr();
    #[allow(unsafe_code)]
    // SAFETY: the buffer holds as many as the call was told.
    let listed = unsafe { D3DKMTEnumAdapters2(&raw mut list) };
    if listed != STATUS_SUCCESS {
        return Vec::new();
    }
    found
        .iter()
        .take(list.NumAdapters as usize)
        .map(|adapter| Adapter {
            handle: adapter.hAdapter,
            luid: adapter.AdapterLuid,
        })
        .collect()
}

fn ask_adapter(luid: LUID) -> Option<D3DKMT_QUERYSTATISTICS_RESULT> {
    ask_statistics(D3DKMT_QUERYSTATISTICS {
        Type: D3DKMT_QUERYSTATISTICS_ADAPTER,
        AdapterLuid: luid,
        ..Default::default()
    })
}

fn ask_engine(luid: LUID, engine: u32) -> Option<D3DKMT_QUERYSTATISTICS_RESULT> {
    ask_statistics(D3DKMT_QUERYSTATISTICS {
        Type: D3DKMT_QUERYSTATISTICS_NODE,
        AdapterLuid: luid,
        Anonymous: D3DKMT_QUERYSTATISTICS_0 {
            QueryNode: D3DKMT_QUERYSTATISTICS_QUERY_NODE { NodeId: engine },
        },
        ..Default::default()
    })
}

fn ask_statistics(mut query: D3DKMT_QUERYSTATISTICS) -> Option<D3DKMT_QUERYSTATISTICS_RESULT> {
    #[allow(unsafe_code)]
    // SAFETY: the call reads the question and writes the answer into the
    // same structure, though it is declared to take a constant pointer.
    let status = unsafe { D3DKMTQueryStatistics((&raw mut query).cast_const()) };
    (status == STATUS_SUCCESS).then_some(query.QueryResult)
}

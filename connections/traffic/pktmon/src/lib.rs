//! # PktMon
//!
//! This is pktmon 0.6.2 by emmachase (https://github.com/emmachase/pktmon, MIT, see LICENSE), without what LODEST4R doesn't use.
//! What was changed is marked with "CHANGED". Why: docs of `Capture::new`.
//!
//!
//! PktMon is a library for capturing network packets on Windows using the
//! PktMon driver, which is included by default with Windows 10 and later.
//!
//! See [here](https://learn.microsoft.com/en-us/windows-server/networking/technologies/pktmon/pktmon)
//! for more information about the PktMon service.
//!
//! ## Features
//!
//! - Easy-to-use high-level interface for packet capture
//! - Filter support for protocol, ports, IP addresses, and more
//!
//! ## Requirements
//!
//! - Windows 10 or later
//! - Administrator privileges are required to talk to the PktMon service
//!
//! ## Usage
//!
//! See [Capture].
//!
//! ```no_run
//! use pktmon::{Capture, filter::{PktMonFilter, TransportProtocol}};
//!
//! fn main() {
//!     // Create a new capture instance
//!     let mut capture = Capture::new().unwrap();
//!
//!     // Add a filter to capture UDP traffic on port 1234
//!     capture.add_filter(PktMonFilter {
//!         name: "UDP Filter".to_string(),
//!         transport_protocol: Some(TransportProtocol::UDP),
//!         port: 1234.into(),
//!
//!         ..PktMonFilter::default()
//!     }).unwrap();
//!     
//!     // Start capturing
//!     capture.start().unwrap();
//!     
//!     // Get and print the next packet
//!     let packet = capture.next_packet().unwrap();
//!     println!("{:?}", packet.payload);
//!     
//!     // Stop capturing
//!     capture.stop().unwrap();
//!     
//!     // Unload the driver when done
//!     capture.unload().unwrap();
//! }
//! ```

use filter::PktMonFilter;
use legacy::LegacyBackend;
use log::{debug, info};
use realtime::RealTimeBackend;
use std::{
    fmt::Debug,
    io,
    sync::mpsc::{RecvError, RecvTimeoutError, TryRecvError},
    time::Duration,
};

mod ctypes;
pub mod filter;
mod legacy;
mod realtime;
mod util;

#[derive(Debug, Clone, Hash, PartialEq, Eq)]
pub enum PacketPayload {
    Unknown(Vec<u8>),
    Ethernet(Vec<u8>),
    WiFi(Vec<u8>),
    IP(Vec<u8>),
    HTTP(Vec<u8>),
    TCP(Vec<u8>),
    UDP(Vec<u8>),
    ARP(Vec<u8>),
    ICMP(Vec<u8>),
    ESP(Vec<u8>),
    AH(Vec<u8>),
    L4Payload(Vec<u8>),
}

impl PacketPayload {
    pub fn to_vec(&self) -> &Vec<u8> {
        match self {
            PacketPayload::Unknown(payload) => payload,
            PacketPayload::Ethernet(payload) => payload,
            PacketPayload::WiFi(payload) => payload,
            PacketPayload::IP(payload) => payload,
            PacketPayload::HTTP(payload) => payload,
            PacketPayload::TCP(payload) => payload,
            PacketPayload::UDP(payload) => payload,
            PacketPayload::ARP(payload) => payload,
            PacketPayload::ICMP(payload) => payload,
            PacketPayload::ESP(payload) => payload,
            PacketPayload::AH(payload) => payload,
            PacketPayload::L4Payload(payload) => payload,
        }
    }
}

#[derive(Debug, Clone, Hash, PartialEq, Eq)]
pub struct Packet {
    /// Component ID where the packet was captured
    /// Use this to group packets into individual streams
    pub component_id: u16,
    /// Packet payload differentiated by captured protocol
    pub payload: PacketPayload,
}

pub(crate) trait CaptureBackend: Debug + Send {
    fn start(&mut self) -> io::Result<()>;
    fn stop(&mut self) -> io::Result<()>;
    fn unload(&mut self) -> io::Result<()>;
    fn add_filter(&mut self, filter: PktMonFilter) -> io::Result<()>;
    fn next_packet(&self) -> Result<Packet, RecvError>;
    fn next_packet_timeout(&self, timeout: Duration) -> Result<Packet, RecvTimeoutError>;
    fn try_next_packet(&self) -> Result<Packet, TryRecvError>;

}

#[derive(Debug)]
enum DispatchCaptureBackend {
    Legacy(LegacyBackend),
    RealTime(RealTimeBackend),
}

macro_rules! dispatch {
    ($backend:ident, $method:ident($($args:tt)*)) => {
        match $backend {
            DispatchCaptureBackend::Legacy(backend) => backend.$method($($args)*),
            DispatchCaptureBackend::RealTime(backend) => backend.$method($($args)*),
        }
    };
}

impl CaptureBackend for DispatchCaptureBackend {
    fn start(&mut self) -> io::Result<()> {
        dispatch!(self, start())
    }

    fn stop(&mut self) -> io::Result<()> {
        dispatch!(self, stop())
    }

    fn unload(&mut self) -> io::Result<()> {
        dispatch!(self, unload())
    }

    fn add_filter(&mut self, filter: PktMonFilter) -> io::Result<()> {
        dispatch!(self, add_filter(filter))
    }

    fn next_packet(&self) -> Result<Packet, RecvError> {
        dispatch!(self, next_packet())
    }

    fn next_packet_timeout(&self, timeout: Duration) -> Result<Packet, RecvTimeoutError> {
        dispatch!(self, next_packet_timeout(timeout))
    }

    fn try_next_packet(&self) -> Result<Packet, TryRecvError> {
        dispatch!(self, try_next_packet())
    }

}

/// A packet capture instance that uses the Windows PktMon driver to capture network traffic.
///
/// The `Capture` struct provides a high-level interface for capturing network packets using
/// the Windows PktMon driver. It manages the driver lifecycle, ETW session, and packet
/// consumption.
///
/// # Examples
///
/// ```no_run
/// use pktmon::{Capture, filter::{PktMonFilter, TransportProtocol}};
///
/// // Create a new capture instance
/// let mut capture = Capture::new().unwrap();
///
/// // Add a filter to capture UDP traffic on port 23301
/// capture.add_filter(PktMonFilter {
///     name: "UDP Filter".to_string(),
///     transport_protocol: Some(TransportProtocol::UDP),
///     port: 23301.into(),
///     ..PktMonFilter::default()
/// }).unwrap();
///
/// // Start capturing
/// capture.start().unwrap();
///
/// // Get the next packet
/// let packet = capture.next_packet().unwrap();
/// println!("{:?}", packet.payload);
///
/// // Stop capturing
/// capture.stop().unwrap();
///
/// // Unload the driver when done
/// capture.unload().unwrap();
/// ```
///
/// # Driver Lifecycle
///
/// The PktMon driver is loaded when creating a new `Capture` instance and remains loaded
/// until either:
/// - The `unload()` method is explicitly called
/// - The `Capture` instance is dropped
///
/// # Filters
///
/// Filters should be added before starting the capture using [`add_filter()`](Capture::add_filter).
/// Multiple filters can be added to capture different types of traffic.
/// If a packet matches any filter, it will be captured.
///
/// # Resource Cleanup
///
/// The `Capture` struct implements `Drop` to ensure proper cleanup of resources. When dropped:
/// 1. The capture is stopped if running
/// 2. The ETW session is deactivated
/// 3. The ETW consumer is stopped
///
/// However, it's recommended to explicitly call `stop()` and `unload()` when done to handle
/// any potential errors.
///
/// # Thread Safety
///
/// The `Capture` struct can be safely shared between threads using standard synchronization
/// primitives like `Arc<Mutex<Capture>>`. See the examples directory for a threaded example.
pub struct Capture {
    backend: DispatchCaptureBackend,
    running: bool,
}

impl Debug for Capture {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "PktMon Capture {{ backend: {:?} }}", self.backend)
    }
}

impl Capture {
    /// Create a new capture instance.
    pub fn new() -> io::Result<Self> {
        // CHANGED for LODEST4R: the older interface comes first. The newer one can't hand on anything larger than 9000 bytes,
        // and Windows glues several packets of the same sender into one of up to 65535 before anybody sees them.
        let backend = match LegacyBackend::new() {
            Ok(backend) => DispatchCaptureBackend::Legacy(backend),
            Err(e) => {
                log::warn!("The older interface didn't start: {e}");
                DispatchCaptureBackend::RealTime(RealTimeBackend::new()?)
            }
        };

        Ok(Self {
            backend,
            running: false,
        })
    }

    /// CHANGED: whether packets of any size come through as they are.
    pub fn whole(&self) -> bool {
        matches!(self.backend, DispatchCaptureBackend::Legacy(_))
    }

    /// Start the capture.
    ///
    /// Ensure to add filters before starting the capture.
    pub fn start(&mut self) -> io::Result<()> {
        if self.running {
            return Ok(());
        }

        debug!("Starting capture...");

        self.backend.start()?;
        self.running = true;

        info!("Capture started");

        Ok(())
    }

    /// Stop the capture.
    ///
    /// You may still receive packets after stopping the capture.
    pub fn stop(&mut self) -> io::Result<()> {
        if !self.running {
            return Ok(());
        }

        debug!("Stopping capture...");

        self.running = false;
        self.backend.stop()?;

        info!("Capture stopped");

        Ok(())
    }

    /// Unload the PktMon driver.
    ///
    /// This will ensure the driver isn't used after this.
    pub fn unload(mut self) -> io::Result<()> {
        if self.running {
            self.stop()?;
        }

        self.backend.unload()?;

        // Take self and drop it to ensure the driver isn't used after this
        drop(self);

        Ok(())
    }

    /// Add a filter to the capture.
    pub fn add_filter(&mut self, filter: PktMonFilter) -> io::Result<()> {
        self.backend.add_filter(filter)?;
        Ok(())
    }

    /// Get the next packet from the capture.
    ///
    /// Returns an error if the capture isn't running.
    pub fn next_packet(&self) -> Result<Packet, RecvError> {
        self.backend.next_packet()
    }

    /// Try to get the next packet from the capture.
    ///
    /// Returns an error if the capture isn't running.
    pub fn try_next_packet(&self) -> Result<Packet, TryRecvError> {
        self.backend.try_next_packet()
    }

    /// Get the next packet from the capture with a timeout.
    ///
    /// Returns an error if the capture isn't running or if the timeout is reached.
    pub fn next_packet_timeout(&self, timeout: Duration) -> Result<Packet, RecvTimeoutError> {
        self.backend.next_packet_timeout(timeout)
    }
}

impl Drop for Capture {
    fn drop(&mut self) {
        if self.running {
            if let Err(e) = self.stop() {
                debug!("Failed to stop capture: {:?}", e);
            }
        }
    }
}

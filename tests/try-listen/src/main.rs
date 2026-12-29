#[cfg(not(windows))]
fn main() {}
#[cfg(windows)]
fn main() {
    use pktmon::filter::*;
    use std::{collections::BTreeMap, net::UdpSocket, os::windows::io::AsRawSocket, time::{Duration, Instant}};
    use windows::Win32::Networking::WinSock::*;
    env_logger::init();
    let mode = std::env::args().nth(1).unwrap();
    let tcp = std::env::args().nth(2).is_some();
    let to = "192.0.2.1:22101";
    let s = UdpSocket::bind("0.0.0.0:0").unwrap();
    s.connect(to).unwrap();
    let me = s.local_addr().unwrap();
    println!("== {mode} from {me}");
    let raw = SOCKET(s.as_raw_socket() as usize);
    let send = |len: usize, seg: u32| unsafe {
        let r = setsockopt(raw, 17, 2, Some(&seg.to_le_bytes()));
        let body: Vec<u8> = (0..len).map(|i| (i / 1200) as u8).collect();
        println!("send {len} in {seg}: option {r}, {:?}", s.send(&body));
    };
    let sends = || { if tcp { println!("{:?}", std::process::Command::new("curl.exe").args(["-sL", "-o", "NUL", "-w", "%{size_download}", "https://github.com/git/git/archive/refs/tags/v2.50.0.zip"]).output().map(|o| String::from_utf8_lossy(&o.stdout).to_string())); return; } for (l, g) in [(100, 1200), (8400, 1200), (12000, 1200), (30000, 1200), (60000, 1200)] { send(l, g); std::thread::sleep(Duration::from_millis(50)); } };
    let mut sum: BTreeMap<u16, usize> = BTreeMap::new(); let mut big: BTreeMap<u16, usize> = BTreeMap::new();
    let mut got: BTreeMap<(u16, usize), u32> = BTreeMap::new();
    if mode == "raw" {
        unsafe {
            let r = socket(AF_INET.0 as i32, SOCK_RAW, 0).unwrap();
            let std::net::SocketAddr::V4(a) = me else { panic!() };
            let addr = SOCKADDR_IN { sin_family: AF_INET, sin_port: 0, sin_addr: std::mem::transmute(a.ip().octets()), sin_zero: [0; 8] };
            println!("bind {}", bind(r, &addr as *const _ as *const SOCKADDR, 16));
            let on = 3u32; let mut out = 0;
            println!("rcvall {}", WSAIoctl(r, 0x98000001, Some(&on as *const _ as *const _), 4, None, 0, &mut out, None, None));
            setsockopt(r, SOL_SOCKET, SO_RCVTIMEO, Some(&500u32.to_le_bytes()));
            sends();
            let end = Instant::now() + Duration::from_secs(3);
            let mut b = vec![0u8; 65536];
            while Instant::now() < end { let n = recv(r, &mut b, SEND_RECV_FLAGS(0)); if n > 28 && ((tcp && b[9] == 6 && b[20..22] == 443u16.to_be_bytes()) || b[9] == 17 && b[22..24] == 22101u16.to_be_bytes()) { *got.entry((0, if tcp { n as usize / 3000 * 3000 } else { n as usize })).or_default() += 1; *sum.entry(0).or_default() += n as usize; *big.entry(0).or_default() = big.get(&0).copied().unwrap_or(0).max(n as usize); } }
        }
    } else {
        let mut c = pktmon::Capture::new().unwrap();
        c.add_filter(PktMonFilter { name: "t".into(), transport_protocol: Some(if tcp { TransportProtocol::TCP } else { TransportProtocol::UDP }), port: (if tcp { 443u16 } else { 22101 }).into(), ..Default::default() }).unwrap();
        c.start().unwrap();
        std::thread::sleep(Duration::from_secs(1));
        sends();
        let end = Instant::now() + Duration::from_secs(4);
        while Instant::now() < end { if let Ok(p) = c.next_packet_timeout(Duration::from_millis(200)) { let kind = format!("{:?}", p.payload); let kind = kind.split('(').next().unwrap().to_string(); let v = p.payload.to_vec(); if got.is_empty() { println!("first: {kind} {:02x?}", &v[..v.len().min(60)]); } let n = v.len(); if tcp && v.len() > 60 && v[12..14] == [8, 0] && v[34..36] != 443u16.to_be_bytes() { continue; } *got.entry((p.component_id, if tcp { n / 3000 * 3000 } else { n })).or_default() += 1; *sum.entry(p.component_id).or_default() += n; *big.entry(p.component_id).or_default() = (*big.entry(p.component_id).or_default()).max(n); } }
        println!("stop {:?}", c.stop());
        let _ = c.unload();
    }
    for ((part, len), n) in got { println!("part {part}: {len} bytes x{n}"); }
    println!("bytes {sum:?} biggest {big:?}");
}

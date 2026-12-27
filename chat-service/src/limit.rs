//! Per-IP and global rate limits, as token buckets in memory.
//!
//! In memory means per instance. Deploy with one instance (see the README) and the
//! numbers hold. The global bucket keeps the free provider quotas from being spent
//! by a burst from many addresses.

use std::{
    collections::HashMap,
    net::{IpAddr, Ipv6Addr},
    sync::{Mutex, PoisonError},
    time::{Duration, Instant},
};

use crate::config::RateConfig;

/// Addresses tracked at once. Idle ones are pruned when the table is full.
const MAX_TRACKED: usize = 50_000;
const MINUTE: f64 = 60.0;
const DAY: f64 = 86_400.0;

#[derive(Clone, Copy, Debug)]
struct Rate {
    capacity: f64,
    per_second: f64,
}

impl Rate {
    fn new(amount: u32, window_seconds: f64) -> Self {
        Self {
            capacity: f64::from(amount),
            per_second: f64::from(amount) / window_seconds,
        }
    }
}

#[derive(Clone, Copy, Debug)]
struct Bucket {
    tokens: f64,
    at: Instant,
}

impl Bucket {
    fn full(rate: Rate, now: Instant) -> Self {
        Self {
            tokens: rate.capacity,
            at: now,
        }
    }

    fn refill(&mut self, rate: Rate, now: Instant) {
        let elapsed = now.saturating_duration_since(self.at).as_secs_f64();
        self.tokens = (self.tokens + elapsed * rate.per_second).min(rate.capacity);
        self.at = now;
    }

    /// Time until one token is available.
    fn wait(&self, rate: Rate) -> Duration {
        if self.tokens >= 1.0 {
            Duration::ZERO
        } else {
            Duration::from_secs_f64((1.0 - self.tokens) / rate.per_second)
        }
    }
}

struct Buckets {
    by_ip: HashMap<IpAddr, [Bucket; 2]>,
    global: Bucket,
}

pub struct RateLimiter {
    ip_rates: [Rate; 2],
    global_rate: Rate,
    buckets: Mutex<Buckets>,
}

impl RateLimiter {
    pub fn new(config: RateConfig) -> Self {
        let global_rate = Rate::new(config.global_per_minute, MINUTE);
        Self {
            ip_rates: [
                Rate::new(config.per_ip_per_minute, MINUTE),
                Rate::new(config.per_ip_per_day, DAY),
            ],
            global_rate,
            buckets: Mutex::new(Buckets {
                by_ip: HashMap::new(),
                global: Bucket::full(global_rate, Instant::now()),
            }),
        }
    }

    /// Takes one request from the address's buckets and the global one, or says how
    /// long to wait. Nothing is taken when any bucket is empty.
    pub fn check(&self, ip: IpAddr, now: Instant) -> Result<(), Duration> {
        let mut guard = self.buckets.lock().unwrap_or_else(PoisonError::into_inner);
        let Buckets { by_ip, global } = &mut *guard;
        let key = key(ip);

        if !by_ip.contains_key(&key) && by_ip.len() >= MAX_TRACKED {
            let rates = self.ip_rates;
            by_ip.retain(|_, b| {
                b.iter_mut().zip(rates).any(|(b, r)| {
                    b.refill(r, now);
                    b.tokens < r.capacity
                })
            });
            if by_ip.len() >= MAX_TRACKED {
                // Every tracked address is active: this is a flood, not visitors.
                return Err(Duration::from_secs(60));
            }
        }

        let ip_buckets = by_ip
            .entry(key)
            .or_insert_with(|| self.ip_rates.map(|r| Bucket::full(r, now)));
        global.refill(self.global_rate, now);
        for (bucket, rate) in ip_buckets.iter_mut().zip(self.ip_rates) {
            bucket.refill(rate, now);
        }

        let wait = ip_buckets
            .iter()
            .zip(self.ip_rates)
            .map(|(b, r)| b.wait(r))
            .chain([global.wait(self.global_rate)])
            .max()
            .unwrap_or_default();
        if !wait.is_zero() {
            return Err(wait);
        }

        global.tokens -= 1.0;
        for bucket in ip_buckets.iter_mut() {
            bucket.tokens -= 1.0;
        }
        Ok(())
    }
}

/// One key per IPv4 address, and per /64 for IPv6, which is what one home or phone
/// usually gets. IPv4-mapped IPv6 addresses count as IPv4.
fn key(ip: IpAddr) -> IpAddr {
    match ip {
        IpAddr::V4(_) => ip,
        IpAddr::V6(v6) => match v6.to_ipv4_mapped() {
            Some(v4) => IpAddr::V4(v4),
            None => IpAddr::V6(Ipv6Addr::from(u128::from(v6) & !((1u128 << 64) - 1))),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn limiter(minute: u32, day: u32, global: u32) -> RateLimiter {
        RateLimiter::new(RateConfig {
            per_ip_per_minute: minute,
            per_ip_per_day: day,
            global_per_minute: global,
        })
    }

    fn ip(s: &str) -> IpAddr {
        s.parse().unwrap()
    }

    #[test]
    fn allows_a_burst_then_refills() {
        let l = limiter(3, 100, 100);
        let t = Instant::now();
        let a = ip("203.0.113.7");
        for _ in 0..3 {
            assert!(l.check(a, t).is_ok());
        }
        let wait = l.check(a, t).unwrap_err();
        assert!(wait > Duration::from_secs(19) && wait <= Duration::from_secs(20));
        // another address has its own bucket
        assert!(l.check(ip("203.0.113.8"), t).is_ok());
        // one token every 20 seconds
        assert!(l.check(a, t + Duration::from_secs(20)).is_ok());
        assert!(l.check(a, t + Duration::from_secs(20)).is_err());
    }

    #[test]
    fn the_daily_cap_holds_across_minutes() {
        let l = limiter(60, 5, 100);
        let a = ip("198.51.100.1");
        let t = Instant::now();
        for i in 0..5 {
            assert!(l.check(a, t + Duration::from_secs(i * 10)).is_ok());
        }
        let wait = l.check(a, t + Duration::from_secs(60)).unwrap_err();
        assert!(wait > Duration::from_secs(3600));
    }

    #[test]
    fn the_global_bucket_covers_every_address() {
        let l = limiter(10, 100, 2);
        let t = Instant::now();
        assert!(l.check(ip("192.0.2.1"), t).is_ok());
        assert!(l.check(ip("192.0.2.2"), t).is_ok());
        assert!(l.check(ip("192.0.2.3"), t).is_err());
    }

    #[test]
    fn a_refused_request_takes_nothing() {
        let l = limiter(1, 100, 100);
        let t = Instant::now();
        let a = ip("192.0.2.9");
        assert!(l.check(a, t).is_ok());
        for _ in 0..5 {
            assert!(l.check(a, t).is_err());
        }
        assert!(l.check(a, t + Duration::from_secs(60)).is_ok());
    }

    #[test]
    fn ipv6_counts_per_64() {
        let l = limiter(1, 100, 100);
        let t = Instant::now();
        assert!(l.check(ip("2001:db8:1:2::1"), t).is_ok());
        assert!(l.check(ip("2001:db8:1:2:ffff::9"), t).is_err());
        assert!(l.check(ip("2001:db8:1:3::1"), t).is_ok());
        assert_eq!(key(ip("::ffff:192.0.2.1")), ip("192.0.2.1"));
    }
}

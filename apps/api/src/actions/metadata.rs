use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

use laravel::http::client::{Client, reqwest};
use laravel::prelude::*;
use laravel::stream::TryStreamExt;
use scraper::{Html, Selector};
use serde::Serialize;
use url::Url;
use utoipa::ToSchema;

use super::links::{clean, parse_url};
use crate::actor::{Actor, Scope};

const MAX_BYTES: usize = 512 * 1024;
const MAX_REDIRECTS: usize = 4;

/// What a page says about itself: a starting point for the title and description.
#[derive(Debug, Default, PartialEq, Eq, Serialize, ToSchema)]
pub struct Metadata {
    pub url: String,
    pub title: Option<String>,
    pub description: Option<String>,
}

/// Reads a page's title and description. The server makes this request, so without the checks below
/// it could be pointed at the private network it runs in.
pub async fn fetch(actor: &Actor, input: &str) -> laravel::Result<Metadata> {
    actor.require(Scope::LinksWrite)?;
    let mut url = Url::parse(&parse_url(input)?.url)?;

    for _ in 0..=MAX_REDIRECTS {
        let host = url.host_str().or_abort(422)?.to_owned();
        let port = url.port_or_known_default().unwrap_or(443);
        let addresses = public_addresses(&host, port).await?;

        // Connecting to the addresses that were just checked, so a second DNS answer can't swap them.
        let response = Client::new()
            .timeout(8.seconds())
            .user_agent("Mozilla/5.0 (compatible; ProcrastiNation/1.0; +https://procrastination.land)")
            .configure_transport(move |transport| {
                transport
                    .redirect(reqwest::redirect::Policy::none())
                    .no_proxy()
                    .connect_timeout(Duration::from_secs(4))
                    .resolve_to_addrs(&host, &addresses)
            })
            .get(url.as_str())
            .accept("text/html")
            .stream()
            .await
            .map_err(|_| unreachable_page())?;

        if response.redirect() {
            let location = response.header("location").ok_or_else(unreachable_page)?;
            url = url.join(location).map_err(|_| unreachable_page())?;
            if !matches!(url.scheme(), "http" | "https") {
                return Err(unreachable_page());
            }
            continue;
        }
        if !response.successful() {
            return Err(laravel::abort_with(
                422,
                format!("The page answered with {}.", response.status()),
            ));
        }

        let mut body = Vec::new();
        let mut chunks = response.chunks();
        while let Some(chunk) = chunks.try_next().await.map_err(|_| unreachable_page())? {
            body.extend_from_slice(&chunk);
            if body.len() >= MAX_BYTES {
                break;
            }
        }

        return Ok(read(url.as_str(), &String::from_utf8_lossy(&body)));
    }

    Err(laravel::abort_with(422, "The page redirects too many times."))
}

fn unreachable_page() -> laravel::Error {
    laravel::abort_with(422, "Couldn't reach that page.")
}

async fn public_addresses(host: &str, port: u16) -> laravel::Result<Vec<SocketAddr>> {
    let addresses: Vec<SocketAddr> = tokio::net::lookup_host((host.trim_matches(['[', ']']), port))
        .await
        .map_err(|_| unreachable_page())?
        .collect();

    if addresses.is_empty() || !addresses.iter().all(|address| is_public(address.ip())) {
        return Err(unreachable_page());
    }
    Ok(addresses)
}

fn is_public(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => {
            let [a, b, c, _] = ip.octets();
            !(ip.is_private()
                || ip.is_loopback()
                || ip.is_link_local()
                || ip.is_multicast()
                || ip.is_broadcast()
                || ip.is_documentation()
                || a == 0
                || a >= 240
                || (a == 100 && (64..128).contains(&b))
                || (a == 192 && b == 0 && c == 0)
                || (a == 198 && (b == 18 || b == 19)))
        }
        IpAddr::V6(ip) => {
            if let Some(ip) = ip.to_ipv4_mapped() {
                return is_public(ip.into());
            }
            // Only global unicast (2000::/3), minus the ranges that tunnel to an IPv4 address or are documentation.
            let [a, b, ..] = ip.segments();
            (a & 0xe000) == 0x2000 && a != 0x2002 && !(a == 0x2001 && (b == 0 || b == 0xdb8))
        }
    }
}

fn read(url: &str, html: &str) -> Metadata {
    let page = Html::parse_document(html);
    let meta = |names: &[&str]| {
        names.iter().find_map(|name| {
            let selector = Selector::parse(&format!(r#"meta[property="{name}"], meta[name="{name}"]"#)).ok()?;
            clean(page.select(&selector).next()?.attr("content").map(str::to_owned))
        })
    };
    let title = || {
        let selector = Selector::parse("title").ok()?;
        clean(Some(page.select(&selector).next()?.text().collect()))
    };

    Metadata {
        url: url.to_owned(),
        title: meta(&["og:title", "twitter:title"])
            .or_else(title)
            .map(|title| title.chars().take(120).collect()),
        description: meta(&["og:description", "description", "twitter:description"])
            .map(|description| description.chars().take(400).collect()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn private_addresses_are_refused() {
        for private in [
            "127.0.0.1",
            "10.1.2.3",
            "172.16.0.1",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "0.0.0.0",
            "::1",
            "::",
            "fd12:3456::1",
            "fe80::1",
            "::ffff:10.0.0.1",
            "2002:0a00:0001::",
            "64:ff9b::a00:1",
        ] {
            assert!(!is_public(private.parse().unwrap()), "{private}");
        }
        for public in ["1.1.1.1", "93.184.215.14", "2606:4700:4700::1111"] {
            assert!(is_public(public.parse().unwrap()), "{public}");
        }
    }

    #[test]
    fn social_tags_win_over_the_title() {
        let page = r#"<head><title>Plain &amp; simple</title><meta property="og:title" content=" Shared "></head>"#;
        assert_eq!(read("https://a.com/", page).title.as_deref(), Some("Shared"));

        let page = "<head><title>\n Plain &amp; simple </title></head>";
        let metadata = read("https://a.com/", page);
        assert_eq!(metadata.title.as_deref(), Some("Plain & simple"));
        assert_eq!(metadata.description, None);
    }
}

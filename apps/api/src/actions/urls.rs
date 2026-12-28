use url::Url;

/// A web address that is safe to link to, and the key that tells whether we already have it.
#[derive(Debug, PartialEq, Eq)]
pub struct Address {
    pub url: String,
    pub key: String,
}

/// Accepts what people paste (`example.com` too) and refuses anything that isn't a public web page.
/// The scheme check matters: a `javascript:` address would run in a visitor's browser.
pub fn parse(input: &str) -> Option<Address> {
    let input = input.trim();
    let mut url = match Url::parse(input) {
        Ok(url) if url.has_host() || matches!(url.scheme(), "javascript" | "data" | "mailto" | "file") => url,
        _ => Url::parse(&format!("https://{input}")).ok()?,
    };

    if !matches!(url.scheme(), "http" | "https") || !url.username().is_empty() || url.password().is_some() {
        return None;
    }

    drop_tracking(&mut url);

    let host = url.domain()?.trim_end_matches('.');
    if !host.contains('.') {
        return None;
    }

    let mut key = host.strip_prefix("www.").unwrap_or(host).to_owned();
    if let Some(port) = url.port() {
        key.push_str(&format!(":{port}"));
    }
    key.push_str(url.path().trim_end_matches('/'));
    if let Some(query) = url.query().filter(|query| !query.is_empty()) {
        key.push_str(&format!("?{query}"));
    }
    if let Some(fragment) = url.fragment().filter(|fragment| !fragment.is_empty()) {
        key.push_str(&format!("#{fragment}"));
    }

    Some(Address {
        url: url.to_string(),
        key,
    })
}

/// Links copied from newsletters and social networks carry these. They name the sharer, not the page.
fn drop_tracking(url: &mut Url) {
    let is_tracking = |name: &str| name.starts_with("utm_") || matches!(name, "fbclid" | "gclid" | "igshid");
    if !url.query_pairs().any(|(name, _)| is_tracking(&name)) {
        return;
    }

    let kept: Vec<_> = url
        .query_pairs()
        .filter(|(name, _)| !is_tracking(name))
        .map(|(name, value)| (name.into_owned(), value.into_owned()))
        .collect();
    url.set_query(None);
    if !kept.is_empty() {
        url.query_pairs_mut().extend_pairs(kept);
    }
}

#[cfg(test)]
mod tests {
    use super::parse;

    #[test]
    fn the_same_page_has_one_key() {
        for same in [
            "https://www.example.com/",
            "http://example.com",
            "example.com",
            " https://EXAMPLE.com/# ",
        ] {
            assert_eq!(parse(same).unwrap().key, "example.com", "{same}");
        }
    }

    #[test]
    fn paths_queries_and_fragments_tell_pages_apart() {
        let key = |url| parse(url).unwrap().key;

        assert_eq!(key("https://oimo.io/works/clock/"), "oimo.io/works/clock");
        assert_eq!(key("https://a.com/x?y=1"), "a.com/x?y=1");
        assert_eq!(key("https://a.com/fr#position=5"), "a.com/fr#position=5");
    }

    #[test]
    fn tracking_is_dropped() {
        let url = |url| parse(url).unwrap().url;

        assert_eq!(url("https://a.com/x?utm_source=b&fbclid=c"), "https://a.com/x");
        assert_eq!(url("https://a.com/x?y=1&utm_source=b"), "https://a.com/x?y=1");
        assert_eq!(url("https://a.com/x?q=a%20b"), "https://a.com/x?q=a%20b");
    }

    #[test]
    fn only_public_web_pages_are_accepted() {
        for bad in [
            "javascript:alert(1)",
            "data:text/html,hi",
            "file:///etc/passwd",
            "ftp://example.com",
            "https://user:pass@example.com",
            "http://127.0.0.1/",
            "http://[::1]/",
            "localhost",
            "http://intranet/",
            "",
            "not a url",
        ] {
            assert_eq!(parse(bad), None, "{bad}");
        }
    }
}

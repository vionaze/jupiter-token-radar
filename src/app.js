const JUP = {
  tokensSearch: 'https://lite-api.jup.ag/tokens/v2/search?query=',
  price: 'https://lite-api.jup.ag/price/v3?ids=',
  quote: 'https://lite-api.jup.ag/swap/v1/quote'
};

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const DEFAULT_AMOUNT_USDISH = 10;

const els = {
  query: document.querySelector('#query'),
  btn: document.querySelector('#searchBtn'),
  status: document.querySelector('#status'),
  results: document.querySelector('#results')
};

function fmtUsd(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return 'n/a';
  const n = Number(value);
  if (n >= 1) return `$${n.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;
  return `$${n.toLocaleString(undefined, { maximumSignificantDigits: 5 })}`;
}

function fmtCompact(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return 'n/a';
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2, notation: 'compact' });
}

function amountForQuote(token) {
  const decimals = Number(token.decimals ?? 6);
  const price = Number(token.usdPrice || 0);
  const units = price > 0 ? DEFAULT_AMOUNT_USDISH / price : 1;
  return Math.max(1, Math.floor(units * 10 ** decimals)).toString();
}

async function fetchJson(url) {
  const started = performance.now();
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  const ms = Math.round(performance.now() - started);
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const message = data?.error || data?.message || `${res.status} ${res.statusText}`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    err.ms = ms;
    throw err;
  }
  return { data, ms };
}

async function quoteToUsdc(token) {
  if (token.id === USDC_MINT) return { skipped: true, reason: 'USDC itself' };
  const params = new URLSearchParams({
    inputMint: token.id,
    outputMint: USDC_MINT,
    amount: amountForQuote(token),
    slippageBps: '50'
  });
  return fetchJson(`${JUP.quote}?${params.toString()}`);
}

function classify(token, price, quote) {
  const liquidity = Number(price?.liquidity ?? token.liquidity ?? 0);
  const holders = Number(token.holderCount ?? 0);
  const quoteOk = Boolean(quote?.data?.outAmount || quote?.skipped);
  let points = 0;
  if (liquidity > 1_000_000) points += 3; else if (liquidity > 100_000) points += 2; else if (liquidity > 10_000) points += 1;
  if (holders > 50_000) points += 2; else if (holders > 5_000) points += 1;
  if (quoteOk) points += 2;
  if (Math.abs(Number(price?.priceChange24h ?? 0)) > 25) points -= 1;

  if (points >= 5) return ['Liquid', 'good'];
  if (points >= 3) return ['Watch', 'warn'];
  return ['Thin', 'bad'];
}

function card(token, price, quote, quoteError) {
  const [label, tone] = classify(token, price, quote);
  const quoteText = quote?.skipped
    ? quote.reason
    : quote?.data?.outAmount
      ? `${fmtCompact(Number(quote.data.outAmount) / 1e6)} USDC, route: ${quote.data.routePlan?.[0]?.swapInfo?.label || 'unknown'}`
      : quoteError
        ? `${quoteError.status || 'error'}: ${quoteError.message}`
        : 'n/a';

  const verified = token.audit?.isSus || token.isVerified || token.tags?.includes('verified') ? 'has signals' : 'unknown';

  return `<article class="card ${tone}">
    <div class="card-head">
      <img src="${token.icon || ''}" alt="" onerror="this.style.display='none'" />
      <div>
        <h2>${token.symbol || 'UNKNOWN'}</h2>
        <p>${token.name || token.id}</p>
      </div>
      <span class="pill">${label}</span>
    </div>
    <dl>
      <div><dt>Mint</dt><dd><code>${token.id}</code></dd></div>
      <div><dt>Price</dt><dd>${fmtUsd(price?.usdPrice ?? token.usdPrice)}</dd></div>
      <div><dt>24h change</dt><dd>${price?.priceChange24h === undefined ? 'n/a' : `${Number(price.priceChange24h).toFixed(2)}%`}</dd></div>
      <div><dt>Liquidity</dt><dd>${fmtUsd(price?.liquidity ?? token.liquidity)}</dd></div>
      <div><dt>Holders</dt><dd>${fmtCompact(token.holderCount)}</dd></div>
      <div><dt>Quote check</dt><dd>${quoteText}</dd></div>
      <div><dt>Metadata/audit</dt><dd>${verified}</dd></div>
    </dl>
  </article>`;
}

async function scan() {
  const query = els.query.value.trim();
  if (!query) return;
  els.btn.disabled = true;
  els.status.textContent = `Searching Jupiter Tokens V2 for “${query}”…`;
  els.results.innerHTML = '';

  try {
    const { data: tokens, ms } = await fetchJson(`${JUP.tokensSearch}${encodeURIComponent(query)}`);
    const top = Array.isArray(tokens) ? tokens.slice(0, 6) : [];
    if (!top.length) {
      els.status.textContent = 'No tokens found.';
      return;
    }

    els.status.textContent = `Found ${top.length} token candidates in ${ms}ms. Pulling prices and quote checks…`;
    const rendered = [];
    for (const token of top) {
      let price = null, quote = null, quoteError = null;
      try {
        const priceRes = await fetchJson(`${JUP.price}${encodeURIComponent(token.id)}`);
        price = priceRes.data[token.id];
      } catch (err) {
        console.warn('price failed', token.id, err);
      }
      try {
        if (token.id === SOL_MINT || Number(price?.usdPrice ?? token.usdPrice ?? 0) > 0) {
          quote = await quoteToUsdc(token);
        }
      } catch (err) {
        quoteError = err;
      }
      rendered.push(card(token, price, quote, quoteError));
    }
    els.results.innerHTML = rendered.join('');
    els.status.textContent = `Scan complete. ${top.length} candidates checked.`;
  } catch (err) {
    els.status.textContent = `Scan failed: ${err.message}`;
  } finally {
    els.btn.disabled = false;
  }
}

els.btn.addEventListener('click', scan);
els.query.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') scan();
});

scan();

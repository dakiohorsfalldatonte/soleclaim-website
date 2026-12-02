// Sources for figures on the Home page. All taken from the Combined Master Document's
// verified fact sheet (checked 26 Nov - 1 Dec 2026). Fraud cases are alleged.
export type Source = { id: string; text: string; url: string };

export const homeSources: Source[] = [
  {
    id: "tricolor",
    text: "Tricolor: US DOJ SDNY (17 Dec 2025); SEC press release 2026-77 (18 Aug 2026); Banking Dive (JPMorgan charge-off); FStech (Barclays £110m).",
    url: "https://www.justice.gov/usao-sdny/pr/ceo-cfo-coo-charged-connection-billion-dollar-collapse-tricolor-auto",
  },
  {
    id: "firstbrands",
    text: "First Brands: GTR (8 Oct 2025; examiner report, Apr 2026).",
    url: "https://www.gtreview.com/news/americas/weaknesses-in-us-factoring-programmes-critical-to-first-brands-alleged-fraud/",
  },
  {
    id: "mfs",
    text: "MFS: Bloomberg (27 Feb 2026); Bridging & Commercial; FCA (20 Mar 2026); FRC (11 Jun 2026); AJ Bell / Alliance News on HSBC (5 May 2026, reported link).",
    url: "https://www.bridgingandcommercial.co.uk/inside-the-13bn-mfs-black-hole-how-a-bridging-giant-unravelled",
  },
  {
    id: "dimon",
    text: "Jamie Dimon on Tricolor: Banking Dive (14 Oct 2025).",
    url: "https://www.bankingdive.com/news/jpmorgan-dimon-tricolor-charge-off-earnings/802740/",
  },
  {
    id: "bostonfed",
    text: "Federal Reserve Bank of Boston (4 Nov 2026): US bank lending to non-bank financial institutions.",
    url: "https://www.bostonfed.org/news-and-events/news/2026/11/bank-loans-nbfi-private-equity-private-credit.aspx",
  },
  {
    id: "oliverwyman",
    text: "Oliver Wyman (Feb 2026): private credit's next act in Europe.",
    url: "https://www.oliverwyman.com/our-expertise/insights/2026/feb/private-credit-next-act-europe.html",
  },
  {
    id: "redstone",
    text: "RedStone via Cointelegraph (Jun 2025): tokenised private credit, H1 2025.",
    url: "https://cointelegraph.com/news/private-credit-powers-24b-tokenization-market-ethereum-still-dominates-redstone",
  },
  {
    id: "l2fees",
    text: "growthepie (Oct 2026): median Ethereum L2 user fee 0.19 US cents.",
    url: "https://www.growthepie.com/answers/are-ethereum-l2-fees-getting-cheaper",
  },
  {
    id: "consortia",
    text: "GTR on Contour (2023), TradeLens (2022) and we.trade (2022); Trade Finance Global (Dec 2023).",
    url: "https://www.gtreview.com/",
  },
];

export const sourceNumber = (id: string) => homeSources.findIndex((s) => s.id === id) + 1;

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

// Pricing page: the case for the prices (prices themselves are team assumptions).
export const pricingSources: Source[] = [
  {
    id: "fieldexam",
    text: "Field exam fees, about $5,000–$25,000 per exam: Clear Value Lending glossary; SFNet; sample loan agreements.",
    url: "https://clearvaluelending.com/glossary/field-examination",
  },
  {
    id: "landregistry",
    text: "HM Land Registry information services fees (title register copy).",
    url: "https://www.gov.uk/guidance/hm-land-registry-information-services-fees",
  },
  {
    id: "barclays",
    text: "Barclays £228m impairment linked to MFS, Q1 2026: MPA Mag.",
    url: "https://www.mpamag.com/uk/mortgage-industry/market-trends/barclays-to-curb-some-lending-after-huge-mortgage-related-hit/573304",
  },
  {
    id: "confirmation",
    text: "Thomson Reuters Confirmation: \"trusted by more than 20,000 audit firms\"; no fee for banks.",
    url: "https://tax.thomsonreuters.com/en/confirmation",
  },
  {
    id: "mfsaudit",
    text: "MFS 2024 audit fee reported at £72,375; FRC investigation opened 11 Jun 2026: The Accountant.",
    url: "https://www.theaccountant-online.com/news/frc-probes-role-of-small-auditors-in-collapse-of-mfs/",
  },
  {
    id: "secn",
    text: "FCA SECN 2.2.26 R: independent verification of a sample of exposures before an STS securitisation.",
    url: "https://www.handbook.fca.org.uk/handbook/secn2/secn2s2",
  },
  {
    id: "aldermore",
    text: "Aldermore buys a £465m bridging book from Octane Capital (17 Mar 2026): Mortgage Solutions.",
    url: "https://www.mortgagesolutions.co.uk/specialist-lending/bridging/2026/03/17/aldermore-acquires-bridging-loan-book-from-octane-capital/",
  },
  {
    id: "cra",
    text: "FCA credit rating agency market share report (2024): 9 UK-registered agencies. Issuers pay rating fees (e.g. BMW FS prospectus, 2024).",
    url: "https://www.fca.org.uk/publications/corporate/cra-market-share-report-2024",
  },
  {
    id: "nhunter",
    text: "National Hunter: UK lenders' shared fraud-data scheme since 1993.",
    url: "https://www.nhunter.co.uk/about-us/",
  },
];

// How it works page.
export const howSources: Source[] = [
  {
    id: "edpb",
    text: "EDPB Guidelines 02/2025 on blockchain, v2.0 (adopted 7 Jul 2026): keyed or salted hashes can still be personal data.",
    url: "https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf",
  },
  {
    id: "ico",
    text: "ICO guidance on pseudonymisation.",
    url: "https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/pseudonymisation/",
  },
  {
    id: "rfc9497",
    text: "RFC 9497 (IRTF CFRG, Informational): Oblivious Pseudorandom Functions, the basis of the planned split-key fingerprint service.",
    url: "https://www.rfc-editor.org/rfc/rfc9497",
  },
  {
    id: "baseorder",
    text: "Base documentation: transaction ordering (Coinbase-run sequencer).",
    url: "https://docs.base.org/base-chain/network-information/transaction-ordering",
  },
  {
    id: "ethbeat",
    text: "ETHBEAT (formerly L2BEAT), Base risk profile: forced inclusion up to about 12 hours; upgrades by a Coinbase multisig plus an 8-of-11 Security Council.",
    url: "https://ethbeat.org/scaling/projects/base",
  },
  {
    id: "l2fee",
    text: "growthepie (Oct 2026): median Ethereum L2 user fee 0.19 US cents.",
    url: "https://www.growthepie.com/answers/are-ethereum-l2-fees-getting-cheaper",
  },
];

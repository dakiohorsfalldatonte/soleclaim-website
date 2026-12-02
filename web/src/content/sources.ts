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

// Investors page.
export const investorSources: Source[] = [
  {
    id: "valinor",
    text: "Valinor $25m seed led by Castle Island Ventures with Maven 11: Fortune (30 Mar 2026).",
    url: "https://fortune.com/2026/03/30/valinor-seed-round-25-million-crypto-private-credit-blackstone-staffers/",
  },
  {
    id: "birchhill",
    text: "Birch Hill $2.5m pre-seed co-led by ParaFi Capital and Castle Island Ventures: The Block (11 Feb 2026).",
    url: "https://www.theblock.co/post/389399/birch-hill-raises-2-5-million-pre-seed-round-led-by-parafi-capital-and-castle-island-ventures-for-institutional-onchain-credit-infrastructure",
  },
  {
    id: "fence",
    text: "Fence $20m Series A led by Galaxy Ventures: Business Wire (29 Apr 2026).",
    url: "https://www.businesswire.com/news/home/20260429141277/en/",
  },
  {
    id: "galaxy",
    text: "Galaxy Ventures Fund I, final close over $175m: Galaxy (26 Jun 2025).",
    url: "https://www.galaxy.com/insights/perspectives/announcing-175m-final-close-for-galaxy-ventures-fund-i",
  },
  {
    id: "illuminate",
    text: "Illuminate Financial $135m fund, its first to target Series B and later: Osborne Clarke (Apr 2026).",
    url: "https://www.osborneclarke.com/news/osborne-clarke-advises-illuminate-financial-135m-early-growth-fund",
  },
  {
    id: "pactfi",
    text: "PactFi $25m Series A: The Paypers (Mar 2026).",
    url: "https://thepaypers.com/fintech/news/pactfi-raises-usd-25-million-to-build-private-credit-infrastructure",
  },
  {
    id: "setpointb",
    text: "Setpoint $31m Series B (led by 645 Ventures, with Citi and Wells Fargo): Fortune (13 Aug 2024).",
    url: "https://fortune.com/2024/08/13/citi-and-wells-fargo-join-31-million-funding-round-for-loan-startup-setpoint/",
  },
  {
    id: "lenvi",
    text: "Lenvi ALVIN launch: Modern Lender (Sep 2026).",
    url: "https://modernlender.co.uk/lenvi-launches-verification-software-to-protect-against-double-pledging-fraud.html",
  },
  {
    id: "setpointpc",
    text: "Setpoint PledgeCheck launch (29 Oct 2025): Business Wire via Yahoo Finance.",
    url: "https://finance.yahoo.com/news/setpoint-launches-industry-standard-stop-143200333.html",
  },
  {
    id: "monetago",
    text: "MonetaGo live over Swift since Oct 2022: FF News.",
    url: "https://ffnews.com/newsarticle/swift-and-monetago-deliver-major-milestone-in-fight-against-trade-finance-fraud",
  },
  {
    id: "bdla",
    text: "UK bridging loan books: £13.7bn (Q3 2025) and £11.96bn (Q3 2026, survey composition changed): BDLA via Mortgage Solutions.",
    url: "https://www.mortgagesolutions.co.uk/specialist-lending/2026/11/19/bdla-member-lending-rises-by-28-in-q3/",
  },
  {
    id: "oliverwyman",
    text: "Oliver Wyman (Feb 2026): European asset-based finance about €4.2tn, 13% held by non-banks.",
    url: "https://www.oliverwyman.com/our-expertise/insights/2026/feb/private-credit-next-act-europe.html",
  },
];

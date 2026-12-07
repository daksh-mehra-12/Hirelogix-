import React, { useState, useEffect } from 'react';

// Domain mapping dictionary for accurate official company logos
const KNOWN_DOMAINS = {
  // Global Tech & Cloud Titans
  "jpmorganchase": "jpmorganchase.com",
  "jpmorgan": "jpmorganchase.com",
  "jp morgan": "jpmorganchase.com",
  "chase": "chase.com",
  "amazon": "amazon.com",
  "oracle": "oracle.com",
  "sas": "sas.com",
  "sas institute": "sas.com",
  "addepar": "addepar.com",
  "webengage": "webengage.com",
  "google": "google.com",
  "alphabet": "google.com",
  "microsoft": "microsoft.com",
  "meta": "meta.com",
  "facebook": "meta.com",
  "apple": "apple.com",
  "netflix": "netflix.com",
  "uber": "uber.com",
  "airbnb": "airbnb.com",
  "stripe": "stripe.com",
  "spotify": "spotify.com",
  "salesforce": "salesforce.com",
  "adobe": "adobe.com",
  "nvidia": "nvidia.com",
  "intel": "intel.com",
  "cisco": "cisco.com",
  "ibm": "ibm.com",
  
  // IT Consulting & Global Services
  "accenture": "accenture.com",
  "tcs": "tcs.com",
  "tata consultancy services": "tcs.com",
  "infosys": "infosys.com",
  "wipro": "wipro.com",
  "hcl": "hcltech.com",
  "hcltech": "hcltech.com",
  "cognizant": "cognizant.com",
  "capgemini": "capgemini.com",
  "dell": "dell.com",
  "hp": "hp.com",
  "lenovo": "lenovo.com",
  "l&t": "larsentoubro.com",
  "larsen & toubro": "larsentoubro.com",
  "mindtree": "mindtree.com",
  "ltimindtree": "ltimindtree.com",
  "tech mahindra": "techmahindra.com",
  
  // Finance & Fintech & Consulting
  "goldman sachs": "goldmansachs.com",
  "morgan stanley": "morganstanley.com",
  "barclays": "barclays.com",
  "hsbc": "hsbc.com",
  "citi": "citigroup.com",
  "citigroup": "citigroup.com",
  "bank of america": "bankofamerica.com",
  "wells fargo": "wellsfargo.com",
  "fidelity": "fidelity.com",
  "blackrock": "blackrock.com",
  "deloitte": "deloitte.com",
  "pwc": "pwc.com",
  "ey": "ey.com",
  "ernst & young": "ey.com",
  "kpmg": "kpmg.com",
  "mckinsey": "mckinsey.com",
  "bcg": "bcg.com",
  "bain": "bain.com",

  // High Growth Startups & Indian Tech
  "flipkart": "flipkart.com",
  "swiggy": "swiggy.com",
  "zomato": "zomato.com",
  "paytm": "paytm.com",
  "razorpay": "razorpay.com",
  "cred": "cred.club",
  "phonepe": "phonepe.com",
  "ola": "olacabs.com",
  "zepto": "zeptonow.com",
  "blinkit": "blinkit.com",
  "meesho": "meesho.com",
  "nykaa": "nykaa.com",
  "zerodha": "zerodha.com",
  "groww": "groww.in",
  "postman": "postman.com",
  "freshworks": "freshworks.com",
  "browserstack": "browserstack.com",
  "inmobi": "inmobi.com",
  "cleartax": "cleartax.in",
  "urban company": "urbancompany.com",

  // Developer & Cloud Tools
  "atlassian": "atlassian.com",
  "zoom": "zoom.us",
  "slack": "slack.com",
  "github": "github.com",
  "gitlab": "gitlab.com",
  "datadog": "datadoghq.com",
  "snowflake": "snowflake.com",
  "palantir": "palantir.com",
  "crowdstrike": "crowdstrike.com",
  "servicenow": "servicenow.com",
  "intuit": "intuit.com",
  "shopify": "shopify.com",
  "twilio": "twilio.com",
  "dropbox": "dropbox.com",
  "box": "box.com",
  "hubspot": "hubspot.com",
  "square": "squareup.com",
  "block": "squareup.com",
  "paypal": "paypal.com",
  "visa": "visa.com",
  "mastercard": "mastercard.com",
  "american express": "americanexpress.com",
  "walmart": "walmart.com",
  "target": "target.com",
  "siemens": "siemens.com",
  "bosch": "bosch.com",
  "samsung": "samsung.com",
  "sony": "sony.com",
  "qualcomm": "qualcomm.com",
  "amd": "amd.com",
  "broadcom": "broadcom.com",
  "arm": "arm.com",
  "vmware": "vmware.com",
  "red hat": "redhat.com",
  "canonical": "canonical.com",
  "elastic": "elastic.co",
  "mongodb": "mongodb.com",
  "redis": "redis.io",
  "canva": "canva.com",
  "figma": "figma.com",
  "notion": "notion.so",
  "airtable": "airtable.com",
  "linear": "linear.app",
  "vercel": "vercel.com",
  "supabase": "supabase.com",
  "cloudflare": "cloudflare.com",
  "hashicorp": "hashicorp.com",
  "docker": "docker.com",
  "openai": "openai.com",
  "anthropic": "anthropic.com",
  "cohere": "cohere.com",
  "hugging face": "huggingface.co",
  "scale ai": "scale.com",
  "anduril": "anduril.com",
  "databricks": "databricks.com",
  "confluent": "confluent.io"
};

export function resolveCompanyDomain(company = "") {
  if (!company) return "";
  const rawKey = String(company).toLowerCase().trim();
  if (Object.prototype.hasOwnProperty.call(KNOWN_DOMAINS, rawKey)) {
    return KNOWN_DOMAINS[rawKey];
  }

  const clean = rawKey
    .replace(/^(the|an|a)\s+/i, "")
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|pvt|private|gmbh|co|technologies|software|solutions|services|group)\b[\.,]?/gi, "")
    .trim();

  if (Object.prototype.hasOwnProperty.call(KNOWN_DOMAINS, clean)) {
    return KNOWN_DOMAINS[clean];
  }

  // Do not guess unverified .com domains to prevent 404 console errors
  return "";
}

export function getCompanyLogoUrls(company = "", explicitLogo = "") {
  const urls = [];

  // 1. Explicit logo from scraper / API when available
  if (explicitLogo && explicitLogo.startsWith("http")) {
    urls.push(explicitLogo);
  }

  // 2. Only fetch favicon for verified domains in KNOWN_DOMAINS
  const domain = resolveCompanyDomain(company);
  if (domain) {
    urls.push(`https://www.google.com/s2/favicons?domain=${domain}&sz=128`);
  }

  return urls;
}

const MONOGRAM_STYLES = [
  "bg-coral-accent/15 border-coral-accent/30 text-coral-accent",
  "bg-emerald-500/15 border-emerald-500/30 text-emerald-400",
  "bg-sky-500/15 border-sky-500/30 text-sky-400",
  "bg-amber-500/15 border-amber-500/30 text-amber-400",
  "bg-indigo-500/15 border-indigo-500/30 text-indigo-300"
];

function getCompanyInitials(company = "") {
  const words = String(company || "")
    .trim()
    .split(/\s+/)
    .filter((w) => /[a-zA-Z0-9]/.test(w));
  if (words.length === 0) return "CO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function getMonogramTone(company = "") {
  let hash = 0;
  for (let i = 0; i < company.length; i += 1) {
    hash = (hash * 31 + company.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_STYLES[hash % MONOGRAM_STYLES.length];
}

export default function CompanyLogo({
  company = "",
  logoUrl = "",
  className = "w-11 h-11 rounded-2xl",
  iconSize = "text-xs",
  fallbackClassName = ""
}) {
  const [currentUrlIndex, setCurrentUrlIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [logoCandidates, setLogoCandidates] = useState([]);

  useEffect(() => {
    const candidates = getCompanyLogoUrls(company, logoUrl);
    setLogoCandidates(candidates);
    setCurrentUrlIndex(0);
    setHasError(candidates.length === 0);
  }, [company, logoUrl]);

  const handleImageError = () => {
    if (currentUrlIndex < logoCandidates.length - 1) {
      setCurrentUrlIndex((prev) => prev + 1);
    } else {
      setHasError(true);
    }
  };

  const initials = getCompanyInitials(company);
  const monogramTone = getMonogramTone(company);

  if (hasError || logoCandidates.length === 0) {
    return (
      <div
        className={`${className} ${monogramTone} border flex items-center justify-center font-display font-black tracking-tight ${iconSize} shadow-sm flex-shrink-0 ${fallbackClassName}`}
        title={company}
      >
        {initials}
      </div>
    );
  }

  const currentSrc = logoCandidates[currentUrlIndex];

  return (
    <div
      className={`${className} bg-charcoal-850 border border-white/15 overflow-hidden flex items-center justify-center p-1.5 shadow-sm flex-shrink-0 group relative`}
      title={company}
    >
      <img
        src={currentSrc}
        alt={company}
        onError={handleImageError}
        loading="lazy"
        className="w-full h-full object-contain rounded-xl filter drop-shadow-sm transition-transform duration-300 group-hover:scale-110"
      />
    </div>
  );
}

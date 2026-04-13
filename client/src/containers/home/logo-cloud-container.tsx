export const LogoCloudContainer = () => {
  const logosRow1 = [
    { name: "Linear", logo: <LinearLogo /> },
    { name: "HubSpot", logo: <HubSpotLogo /> },
    { name: "Adidas", logo: <AdidasLogo /> },
    { name: "Dropbox", logo: <DropboxLogo /> },
    { name: "Coinbase", logo: <CoinbaseLogo /> },
    { name: "Grammarly", logo: <GrammarlyLogo /> },
  ];

  const logosRow2 = [
    { name: "Tinder", logo: <TinderLogo /> },
    { name: "Webflow", logo: <WebflowLogo /> },
    { name: "Skoda", logo: <SkodaLogo /> },
    { name: "Fila", logo: <FilaLogo /> },
    { name: "Puma", logo: <PumaLogo /> },
    { name: "Dribbble", logo: <DribbbleLogo /> },
  ];

  return (
    <section className="px-8 lg:px-16">
      <div className="text-center">
        <p className="mb-12 text-sm text-muted-foreground">
          {"Trusted by the world's most innovative companies"}
        </p>

        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-center gap-8 lg:gap-16">
            {logosRow1.map((company) => (
              <div
                key={company.name}
                className="flex items-center text-muted-foreground opacity-70 hover:opacity-100 transition-opacity"
              >
                {company.logo}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-8 lg:gap-16">
            {logosRow2.map((company) => (
              <div
                key={company.name}
                className="flex items-center text-muted-foreground opacity-70 hover:opacity-100 transition-opacity"
              >
                {company.logo}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

function LinearLogo() {
  return (
    <div className="flex items-center gap-2">
      <svg className="size-6" viewBox="0 0 24 24" fill="currentColor">
        <path d="M3.72 14.4l5.88 5.88a9.996 9.996 0 01-5.88-5.88zM2.16 12c0 2.02.6 3.9 1.62 5.46L9.46 3.78A9.996 9.996 0 002.16 12zm8.76-9.84L3.78 9.3c.24.72.6 1.38 1.02 1.98L12 4.14l7.2 7.14c.42-.6.78-1.26 1.02-1.98l-7.14-7.14a9.996 9.996 0 00-2.16 0zm9.24 12.3l-5.88-5.88a9.996 9.996 0 015.88 5.88zm1.68-2.46c0-2.02-.6-3.9-1.62-5.46L14.54 20.22a9.996 9.996 0 007.3-8.22z" />
      </svg>
      <span className="text-lg font-semibold">Linear</span>
    </div>
  );
}

function HubSpotLogo() {
  return <span className="text-xl font-bold tracking-tight">HubSpot</span>;
}

function AdidasLogo() {
  return (
    <svg className="h-8 w-10" viewBox="0 0 40 32" fill="currentColor">
      <path d="M20 0l-4 8h8l-4-8zm-8 16l-4 8h8l-4-8zm16 0l-4 8h8l-4-8zm-8 0l-4 8h8l-4-8z" />
    </svg>
  );
}

function DropboxLogo() {
  return (
    <div className="flex items-center gap-2">
      <svg className="size-6" viewBox="0 0 24 24" fill="currentColor">
        <path d="M6 2l6 4-6 4-6-4 6-4zm12 0l6 4-6 4-6-4 6-4zM0 14l6-4 6 4-6 4-6-4zm18-4l6 4-6 4-6-4 6-4zM6 20l6-4 6 4-6 4-6-4z" />
      </svg>
      <span className="text-lg font-semibold">Dropbox</span>
    </div>
  );
}

function CoinbaseLogo() {
  return <span className="text-xl font-semibold tracking-tight">coinbase</span>;
}

function GrammarlyLogo() {
  return (
    <div className="flex items-center gap-2">
      <svg className="size-5" viewBox="0 0 24 24" fill="currentColor">
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        />
        <path d="M8 12h8M12 8v8" stroke="currentColor" strokeWidth="2" />
      </svg>
      <span className="text-lg font-semibold">grammarly</span>
    </div>
  );
}

function TinderLogo() {
  return (
    <div className="flex items-center gap-2">
      <svg className="size-5" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C8 6 6 10 6 14c0 3.31 2.69 6 6 6s6-2.69 6-6c0-4-2-8-6-12z" />
      </svg>
      <span className="text-lg font-semibold">tinder</span>
    </div>
  );
}

function WebflowLogo() {
  return <span className="text-xl font-bold italic">webflow</span>;
}

function SkodaLogo() {
  return (
    <span className="text-sm font-bold uppercase tracking-widest">Škoda</span>
  );
}

function FilaLogo() {
  return (
    <span className="text-xl font-bold uppercase tracking-tight">Fila</span>
  );
}

function PumaLogo() {
  return <span className="text-lg font-bold italic uppercase">Puma</span>;
}

function DribbbleLogo() {
  return <span className="text-xl font-medium italic">dribbble</span>;
}

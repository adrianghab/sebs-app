import { siteUrl } from "@/lib/site";
import { Body, Button, Container, Head, Heading, Hr, Html, Img, Preview, Section, Text } from "react-email";

// Email clients ignore CSS variables, so the brand hex values are repeated here (see app/globals.css).
const BRAND = "#008036";
const CHARCOAL = "#404040";
const SITE = siteUrl();

const font = "Montserrat, 'Helvetica Neue', Arial, sans-serif";

function Layout({ preview, children }: { preview: string; children: React.ReactNode }) {
  return (
    <Html lang="en-AU">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: "#f5f5f5", fontFamily: font, margin: 0, padding: "24px 0" }}>
        <Container style={{ backgroundColor: "#ffffff", borderRadius: 6, maxWidth: 520, padding: "28px 28px 20px" }}>
          <Img src={`${SITE}/logo.png`} alt="Elements Defence" width={150} height={67} />
          {children}
          <Hr style={{ borderColor: "#e5e5e5", margin: "24px 0 12px" }} />
          <Text style={{ color: CHARCOAL, fontSize: 12, margin: 0 }}>
            Elements Defence · Northern Beaches exterior cleaning and home care · 23 Smith Street, Manly NSW 2095
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const h = { color: "#000000", fontFamily: "Sora, " + font, fontSize: 22, margin: "20px 0 8px" } as const;
const p = { color: "#000000", fontSize: 15, lineHeight: "22px", margin: "0 0 12px" } as const;
const btn = {
  backgroundColor: BRAND,
  borderRadius: 4,
  color: "#ffffff",
  display: "inline-block",
  fontSize: 15,
  fontWeight: 700,
  padding: "12px 20px",
  textDecoration: "none",
} as const;

function Signoff() {
  return (
    <Text style={p}>
      Cheers,
      <br />
      Seb at Elements Defence
    </Text>
  );
}

export function BookingLinkEmail({ name, trade, address, url }: { name: string; trade: string; address: string; url: string }) {
  return (
    <Layout preview={`Pick a time for ${trade}`}>
      <Heading style={h}>Hi {name}, when suits you?</Heading>
      <Text style={p}>
        {trade} is booked in for the work at {address}. Pick up to three times that work for you and they&apos;ll lock one in.
      </Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={url} style={btn}>
          Choose times
        </Button>
      </Section>
      <Text style={{ ...p, color: CHARCOAL, fontSize: 13 }}>The link works for 14 days.</Text>
      <Signoff />
    </Layout>
  );
}

export function AlternativeTimesEmail({ name, trade, url }: { name: string; trade: string; url: string }) {
  return (
    <Layout preview={`${trade} suggested new times`}>
      <Heading style={h}>Hi {name}, a couple of other options</Heading>
      <Text style={p}>{trade} couldn&apos;t make the times you picked, so they&apos;ve suggested a few others. Tap one to lock it in.</Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={url} style={btn}>
          See the times
        </Button>
      </Section>
      <Signoff />
    </Layout>
  );
}

export function BookingConfirmedEmail({
  name,
  trade,
  address,
  when,
  forTrade,
}: {
  name: string;
  trade: string;
  address: string;
  when: string;
  forTrade: boolean;
}) {
  return (
    <Layout preview={`Booked: ${when}`}>
      <Heading style={h}>{forTrade ? `Booked in, ${name}` : `You're booked in, ${name}`}</Heading>
      <Text style={p}>
        <strong>{when}</strong>
        <br />
        {address}
        {forTrade ? null : (
          <>
            <br />
            {trade}
          </>
        )}
      </Text>
      <Text style={p}>The calendar invite is attached. {forTrade ? "Open the app for the job details and photos." : "Reply to this email if anything changes."}</Text>
      {forTrade ? (
        <Section style={{ margin: "16px 0" }}>
          <Button href={`${SITE}/trade`} style={btn}>
            Open the job
          </Button>
        </Section>
      ) : null}
      <Signoff />
    </Layout>
  );
}

export function NewOfferEmail({ name, category, suburb, description }: { name: string; category: string; suburb: string; description: string }) {
  return (
    <Layout preview={`New ${category} job in ${suburb}`}>
      <Heading style={h}>New job for you, {name}</Heading>
      <Text style={p}>
        <strong>
          {category} · {suburb}
        </strong>
        <br />
        {description}
      </Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={`${SITE}/trade`} style={btn}>
          See the job and quote
        </Button>
      </Section>
      <Signoff />
    </Layout>
  );
}

export function JobWonEmail({ name, category, address }: { name: string; category: string; address: string }) {
  return (
    <Layout preview={`The ${category} job is yours`}>
      <Heading style={h}>It&apos;s yours, {name}</Heading>
      <Text style={p}>
        Your quote for the {category.toLowerCase()} job at {address} was accepted. The customer is picking times now. You&apos;ll get an email
        to lock one in.
      </Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={`${SITE}/trade`} style={btn}>
          Open the job
        </Button>
      </Section>
      <Signoff />
    </Layout>
  );
}

export function TimesReadyEmail({ name, address }: { name: string; address: string }) {
  return (
    <Layout preview="The customer picked times">
      <Heading style={h}>Pick a time, {name}</Heading>
      <Text style={p}>The customer at {address} has offered some times. Choose the one that fits your week.</Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={`${SITE}/trade`} style={btn}>
          Choose a time
        </Button>
      </Section>
      <Signoff />
    </Layout>
  );
}

export function TradeWelcomeEmail({ name, business, setupUrl }: { name: string; business: string; setupUrl: string }) {
  return (
    <Layout preview="Set up your Elements Defence login">
      <Heading style={h}>Welcome aboard, {name}</Heading>
      <Text style={p}>
        {business} is set up to get jobs from Elements Defence. When a job in your trade comes in, you&apos;ll get an email, send your
        quote from your phone, and pick a time with the customer.
      </Text>
      <Text style={p}>Tap the button to choose your password. After that you sign in with your email and password.</Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={setupUrl} style={btn}>
          Set up your login
        </Button>
      </Section>
      <Text style={{ ...p, color: CHARCOAL, fontSize: 13 }}>
        The button works once, within 24 hours. If it has expired, go to {SITE.replace(/^https?:\/\//, "")} and tap &quot;First time or forgot
        your password&quot;.
      </Text>
      <Signoff />
    </Layout>
  );
}

export function ReviewRequestEmail({ name, trade, url }: { name: string; trade: string; url: string }) {
  return (
    <Layout preview="How did we go?">
      <Heading style={h}>How did we go, {name}?</Heading>
      <Text style={p}>
        Thanks for having {trade} out. It takes ten seconds to tell us how it went, and it helps us keep the standard high.
      </Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={url} style={btn}>
          Rate the job
        </Button>
      </Section>
      <Signoff />
    </Layout>
  );
}

export function AgentRequestEmail({ agent, address, description, url }: { agent: string; address: string; description: string; url: string }) {
  return (
    <Layout preview={`New request from ${agent}`}>
      <Heading style={h}>New request from {agent}</Heading>
      <Text style={p}>
        <strong>{address}</strong>
        <br />
        {description}
      </Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={url} style={btn}>
          Open the job
        </Button>
      </Section>
    </Layout>
  );
}

export function AgentWelcomeEmail({ name, setupUrl }: { name: string; setupUrl: string }) {
  return (
    <Layout preview="Set up your Elements Defence login">
      <Heading style={h}>Hi {name}, you&apos;re set up</Heading>
      <Text style={p}>
        You can now send jobs straight to Elements Defence: the address, what needs doing and a few photos. You&apos;ll see each job&apos;s
        progress, booking time and cost in one place.
      </Text>
      <Text style={p}>Tap the button to choose your password. After that you sign in with your email and password.</Text>
      <Section style={{ margin: "20px 0" }}>
        <Button href={setupUrl} style={btn}>
          Set up your login
        </Button>
      </Section>
      <Text style={{ ...p, color: CHARCOAL, fontSize: 13 }}>
        The button works once, within 24 hours. If it has expired, go to {SITE.replace(/^https?:\/\//, "")} and tap &quot;First time or forgot
        your password&quot;.
      </Text>
      <Signoff />
    </Layout>
  );
}

export function JobClosedEmail({ name, category, suburb, reason }: { name: string; category: string; suburb: string; reason: "lost" | "cancelled" }) {
  return (
    <Layout preview={reason === "lost" ? "That job went to another quote" : "That job has been cancelled"}>
      <Heading style={h}>Thanks, {name}</Heading>
      <Text style={p}>
        {reason === "lost"
          ? `The ${category.toLowerCase()} job in ${suburb} went with another quote this time. Thanks for getting a price in. There'll be more coming.`
          : `The ${category.toLowerCase()} job in ${suburb} has been cancelled, so there's nothing more to do on it.`}
      </Text>
      <Signoff />
    </Layout>
  );
}

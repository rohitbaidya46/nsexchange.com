import { Link } from 'react-router-dom';
import { Building2, LifeBuoy, Mail, MessagesSquare } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { env } from '@/config/env';
import { COMPANY } from '@/config/site';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { GrievanceCard, TicketForm } from '@/features/support/SupportPage';

export default function ContactPage() {
  useDocumentMeta({ title: 'Contact us – NS Exchange', description: 'Contact NS Exchange support, raise a ticket, or reach our Grievance Officer.' });
  const cards = [
    { icon: Mail, title: 'Email support', body: <a className="text-primary underline" href={`mailto:${env.supportEmail}`}>{env.supportEmail}</a>, note: 'We reply within 24 hours, 7 days a week.' },
    { icon: LifeBuoy, title: 'Help centre', body: <Link className="text-primary underline" to="/help">Search answers</Link>, note: 'KYC, deposits, withdrawals, tax and security.' },
    { icon: MessagesSquare, title: 'P2P order issue?', body: <Link className="text-primary underline" to="/p2p/orders">Open your order</Link>, note: 'Raise a dispute from the order page so the chat and evidence stay together.' },
    { icon: Building2, title: 'Institutions & market makers', body: <Link className="text-primary underline" to="/api">API & market makers</Link>, note: 'Large trades: see the OTC desk.' },
  ];
  return (
    <div className="container max-w-5xl space-y-8 py-8">
      <div>
        <h1 className="text-3xl font-bold">Contact us</h1>
        <p className="mt-1 text-muted-foreground">NS Exchange is operated by {COMPANY}. We’ll never ask for your password, 2FA codes or OTPs.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.title} className="p-4">
            <c.icon className="h-5 w-5 text-primary" aria-hidden />
            <h2 className="mt-2 font-semibold">{c.title}</h2>
            <p className="mt-1 text-sm">{c.body}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.note}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <TicketForm />
        <GrievanceCard />
      </div>
    </div>
  );
}

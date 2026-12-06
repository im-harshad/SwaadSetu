"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Box,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";

const FAQS = [
  {
    q: "How do restaurants join and go live on SwaadSetu?",
    a: "Register your restaurant account, select your onboarding plan, and submit your onboarding payment reference. Once our platform Super Admin verifies your payment and approves your account, your Owner, Front-Desk Staff, and Kitchen Staff workspaces unlock immediately.",
  },
  {
    q: "How does the 3D Interactive Dining Room work for guests?",
    a: "When a guest scans a table QR code, they enter your restaurant's interactive 3D dining pavilion powered by WebGL. Guests can roam freely, switch lighting moods, take a guided 3D Chef's Tour, consult the Virtual Waiter, and click any 3D dish or station tray item to customize and order.",
  },
  {
    q: "Which roles exist inside an approved restaurant?",
    a: "Each approved restaurant operates with three clear roles: Restaurant Owner (menus, tables, QR codes, staff, analytics, settings), Front-Desk Staff (order approval, counter billing, serving), and Kitchen Staff (live preparation queue and ready dispatch).",
  },
  {
    q: "Does the Virtual Waiter invent ingredients or allergens?",
    a: "Never. The Virtual Waiter is a deterministic rule-based guide built strictly on the menu records, dietary tags, ingredients, and allergen fields stored by the restaurant.",
  },
];

const SHOWCASE_TABS = [
  {
    id: "3d-dining",
    label: "3D Virtual Room & Waiter",
    icon: Box,
    title: "An Interactive 3D Culinary Pavilion at Every Table",
    description:
      "Turn ordinary QR ordering into a memorable dining ritual. Guests explore illuminated culinary counters in 3D, switch between Royal Candlelight, Saffron Courtyard, or Evening Lounge moods, and ask the Virtual Waiter for dietary or pairing suggestions.",
    highlights: [
      "Category-specific 3D dish sculptures with Veg/Non-Veg rings",
      "1-click Guided 3D Chef's Tour & Floor Radar Mini-Map",
      "Zero-clutter Station Tasting Tray for 180+ dish menus",
    ],
  },
  {
    id: "operations",
    label: "Front-Desk & Kitchen Sync",
    icon: ChefHat,
    title: "Real-Time Table-to-Kitchen Coordination",
    description:
      "Every customized order is price-verified on the server, protected by OTP & idempotency keys, confirmed by Front-Desk Staff, and dispatched instantaneously via Socket.IO to the Kitchen Display System.",
    highlights: [
      "Server-controlled state machine prevents invalid transitions",
      "Dedicated Front-Desk Approval & Cash Counter Settlement",
      "3-column Kitchen Display with elapsed timers & reconnect recovery",
    ],
  },
  {
    id: "governance",
    label: "Paid Onboarding & Isolation",
    icon: ShieldCheck,
    title: "Verified Multi-Tenant SaaS Architecture",
    description:
      "Built for real hospitality networks. Restaurants register, submit onboarding payment verification, and unlock operations upon Super Admin approval—with strict tenant isolation across database queries, APIs, and Socket rooms.",
    highlights: [
      "Opaque, revocable table QR tokens prevent table spoofing",
      "Role-enforced access: Owner, Front-Desk Staff & Kitchen Staff",
      "Audit logs & timezone-aware analytics powered by live MySQL records",
    ],
  },
] as const;

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeTab, setActiveTab] = useState<(typeof SHOWCASE_TABS)[number]["id"]>("3d-dining");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactRestaurant, setContactRestaurant] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const currentShowcase = SHOWCASE_TABS.find((t) => t.id === activeTab) ?? SHOWCASE_TABS[0];

  const handleInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactRestaurant.trim()) {
      toast.error("Please fill in your name, email, and restaurant name.");
      return;
    }
    setContactSubmitted(true);
    toast.success("Inquiry received! Register your restaurant whenever you are ready.");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FCF9F4] text-[#1C1917]">
      {/* Header Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E6DCCF] bg-[#FCF9F4]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#9A3412] text-white shadow-xs">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-[#1C1917]">SwaadSetu</span>
              <span className="hidden sm:inline-block ml-2 text-xs font-medium text-[#9A3412] bg-[#F6EFE6] px-2 py-0.5 rounded-full">
                Digital Dining Platform
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#44403C]">
            <a href="#showcase" className="hover:text-[#9A3412] transition-colors">
              Interactive Platform
            </a>
            <a href="#what-we-do" className="hover:text-[#9A3412] transition-colors">
              Capabilities
            </a>
            <a href="#plans" className="hover:text-[#9A3412] transition-colors">
              Onboarding Plans
            </a>
            <a href="#faq" className="hover:text-[#9A3412] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Register Restaurant</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#E6DCCF] bg-gradient-to-b from-[#FCF9F4] to-[#F6EFE6]/60 py-16 sm:py-24">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <Badge>Next-Generation Hospitality SaaS</Badge>
              <h1 className="text-4xl font-bold tracking-tight text-[#1C1917] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.1]">
                Har Table Par, Ek Naya <span className="text-[#9A3412]">Swaad Experience.</span>
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#57534E] sm:text-lg">
                SwaadSetu replaces static QR menus with an interactive{" "}
                <strong>3D Digital Dining Room</strong>, an intelligent rule-based{" "}
                <strong>Virtual Waiter</strong>, and real-time Front-Desk-to-Kitchen
                orchestration—helping restaurants delight every guest while keeping complete
                operational control.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/register">
                  <Button size="lg" className="gap-2">
                    Register Your Restaurant
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="outline" size="lg">
                    Partner Sign In
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-xs">
                <div className="rounded-xl border border-[#E6DCCF] bg-white px-4 py-3">
                  <p className="font-bold text-[#1C1917] text-sm">0% Commission</p>
                  <p className="text-[#6B635B] mt-0.5">
                    Flat onboarding, keep every rupee of revenue
                  </p>
                </div>
                <div className="rounded-xl border border-[#E6DCCF] bg-white px-4 py-3">
                  <p className="font-bold text-[#1C1917] text-sm">WebGL 3D Room</p>
                  <p className="text-[#6B635B] mt-0.5">No app install required on guest phones</p>
                </div>
                <div className="rounded-xl border border-[#E6DCCF] bg-white px-4 py-3">
                  <p className="font-bold text-[#1C1917] text-sm">Live Socket Sync</p>
                  <p className="text-[#6B635B] mt-0.5">Instant Front-Desk &amp; Kitchen updates</p>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Interactive Architecture Card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <Card className="overflow-hidden border-[#E6DCCF] shadow-md">
                <div className="bg-[#1C1917] px-5 py-4 text-white flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-amber-300">
                      SwaadSetu Lifecycle
                    </p>
                    <h2 className="mt-0.5 text-base font-semibold">
                      From Onboarding to 3D Table Service
                    </h2>
                  </div>
                  <Sparkles className="h-5 w-5 text-amber-300" />
                </div>
                <CardContent className="space-y-3 p-5 text-sm bg-white">
                  <div className="flex items-start gap-3 rounded-xl bg-[#FCF9F4] p-3.5 border border-[#E6DCCF]">
                    <CreditCard className="h-5 w-5 text-[#9A3412] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold">1. Register &amp; Submit Onboarding Fee</p>
                      <p className="text-xs text-[#6B635B]">
                        Pick Starter or Pro, submit your transaction reference, and get verified by
                        our Super Admin.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl bg-[#FCF9F4] p-3.5 border border-[#E6DCCF]">
                    <Users className="h-5 w-5 text-[#9A3412] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold">2. Unlock Owner, Front-Desk &amp; Kitchen</p>
                      <p className="text-xs text-[#6B635B]">
                        Build your menu, generate revocable table QRs, and assign Front-Desk &amp;
                        Kitchen staff.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl bg-[#FCF9F4] p-3.5 border border-[#E6DCCF]">
                    <Box className="h-5 w-5 text-[#9A3412] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold">3. Guests Roam Your 3D Culinary Pavilion</p>
                      <p className="text-xs text-[#6B635B]">
                        Guests scan at their table, explore 3D dish stations, verify OTP, and track
                        cooking live.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* Interactive Feature Showcase Tabs */}
        <section id="showcase" className="py-16 border-b border-[#E6DCCF] bg-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <Badge variant="neutral">Built for Guests &amp; Hospitality Teams</Badge>
              <h2 className="text-3xl font-bold tracking-tight">
                Explore What Sets SwaadSetu Apart
              </h2>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {SHOWCASE_TABS.map((tab) => {
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#9A3412] text-white border-[#9A3412]"
                        : "bg-[#FCF9F4] text-[#44403C] border-[#E6DCCF] hover:border-[#9A3412]"
                    }`}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Card className="bg-[#FCF9F4] border-[#E6DCCF] overflow-hidden">
              <CardContent className="p-6 sm:p-8 grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#9A3412] text-white">
                    <currentShowcase.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-2xl font-bold text-[#1C1917]">{currentShowcase.title}</h3>
                  <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                    {currentShowcase.description}
                  </p>
                  <ul className="space-y-2.5 pt-1">
                    {currentShowcase.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2.5 text-sm text-[#1C1917]">
                        <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-5">
                  <div className="rounded-2xl border border-[#E6DCCF] bg-[#1C1917] p-5 text-[#FCF9F4] space-y-4 shadow-lg">
                    <div className="flex items-center justify-between text-xs text-amber-300">
                      <span className="uppercase tracking-wider font-semibold">
                        {currentShowcase.label}
                      </span>
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="space-y-2.5 text-xs">
                      {currentShowcase.id === "3d-dining" && (
                        <>
                          <div className="rounded-lg bg-stone-800 p-3 border border-stone-700">
                            <p className="font-semibold text-amber-200">
                              Ambience Mode: Royal Candlelight
                            </p>
                            <p className="text-stone-300 mt-1">
                              Walking past Sizzlers &amp; Pizza Counters · 3D Dishes Active
                            </p>
                          </div>
                          <div className="rounded-lg bg-stone-800 p-3 border border-stone-700">
                            <p className="font-semibold text-emerald-300">
                              Virtual Waiter Recommendation
                            </p>
                            <p className="text-stone-300 mt-1">
                              Pair your Punjabi Paneer Tikka Pizza with Kesar Mango Lassi
                            </p>
                          </div>
                        </>
                      )}
                      {currentShowcase.id === "operations" && (
                        <>
                          <div className="rounded-lg bg-stone-800 p-3 border border-stone-700 flex justify-between">
                            <span>Table T-01 · #SS-1042</span>
                            <span className="text-amber-300 font-semibold">PENDING APPROVAL</span>
                          </div>
                          <div className="rounded-lg bg-stone-800 p-3 border border-stone-700 flex justify-between">
                            <span>Kitchen Display · Prep Queue</span>
                            <span className="text-emerald-300 font-semibold">PREPARING · 6m</span>
                          </div>
                        </>
                      )}
                      {currentShowcase.id === "governance" && (
                        <>
                          <div className="rounded-lg bg-stone-800 p-3 border border-stone-700 flex justify-between">
                            <span>Tenant Isolation</span>
                            <span className="text-emerald-300 font-semibold">ENFORCED</span>
                          </div>
                          <div className="rounded-lg bg-stone-800 p-3 border border-stone-700 flex justify-between">
                            <span>Onboarding Verification</span>
                            <span className="text-amber-300 font-semibold">SUPER ADMIN</span>
                          </div>
                        </>
                      )}
                    </div>
                    <Link href="/register" className="block">
                      <Button className="w-full" size="sm">
                        Launch for Your Restaurant
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="what-we-do" className="py-16 border-b border-[#E6DCCF] bg-[#FCF9F4]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight">
                Complete Capabilities for Modern Hospitality
              </h2>
              <p className="mt-2 text-[#57534E]">
                Engineered for reliability, server-calculated billing accuracy, and rich guest
                engagement.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Box,
                  title: "3D Interactive Culinary Pavilion",
                  desc: "Multi-ring 3D dining room with custom dish sculptures, floor radar mini-map, craving flights, and instant Station Tasting Trays.",
                },
                {
                  icon: QrCode,
                  title: "Opaque & Revocable Table QRs",
                  desc: "Generate, print, regenerate, or revoke table QR codes with expiring sessions so guests never spoof another table.",
                },
                {
                  icon: ClipboardCheck,
                  title: "Front-Desk Order Desk",
                  desc: "Approve, reject with reason, mark served, or record Cash-at-Counter payments with instant customer timeline updates.",
                },
                {
                  icon: ChefHat,
                  title: "Kitchen Display System",
                  desc: "High-contrast New, Preparing, and Ready columns built for kitchen tablets with HTTP state recovery on reconnect.",
                },
                {
                  icon: LayoutDashboard,
                  title: "Live Business Analytics",
                  desc: "Timezone-accurate daily revenue, order counts, top-selling dishes, and status distribution queried from real order rows.",
                },
                {
                  icon: ShieldCheck,
                  title: "OTP & Transactional Safety",
                  desc: "Hashed OTP verification, server-only price/tax math, historical order snapshots, and idempotent order submission.",
                },
              ].map((feat) => (
                <Card key={feat.title} className="bg-white">
                  <CardHeader className="pb-2">
                    <feat.icon className="h-5 w-5 text-[#9A3412]" />
                    <CardTitle className="text-base pt-2">{feat.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-[#57534E] leading-relaxed">{feat.desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Onboarding Plans */}
        <section id="plans" className="py-16 border-b border-[#E6DCCF] bg-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <Badge>Transparent Onboarding</Badge>
              <h2 className="text-3xl font-bold tracking-tight">Restaurant Onboarding Plans</h2>
              <p className="text-sm text-[#6B635B]">
                Register your restaurant, submit your onboarding fee, and unlock full access upon
                Super Admin verification.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card className="bg-[#FCF9F4] flex flex-col justify-between">
                <CardHeader>
                  <CardTitle className="text-xl">SwaadSetu Starter</CardTitle>
                  <p className="text-3xl font-bold text-[#9A3412] tabular-nums pt-2">₹1,999</p>
                  <p className="text-xs text-[#6B635B]">One-time onboarding activation</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2 text-sm text-[#44403C]">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      Up to 15 dining tables with revocable QRs
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      3D Interactive Dining Room &amp; Virtual Waiter
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      Owner, Front-Desk &amp; Kitchen Staff access
                    </li>
                  </ul>
                  <Link href="/register?plan=STARTER" className="block">
                    <Button variant="outline" className="w-full">
                      Register with Starter
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <Card className="border-[#9A3412] bg-white flex flex-col justify-between shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl">SwaadSetu Pro</CardTitle>
                    <Badge>Recommended</Badge>
                  </div>
                  <p className="text-3xl font-bold text-[#9A3412] tabular-nums pt-2">₹4,999</p>
                  <p className="text-xs text-[#6B635B]">One-time onboarding activation</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2 text-sm text-[#44403C]">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      Unlimited tables, categories &amp; custom modifiers
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      Full 3D Pavilion + Ambience Switcher + Chef&apos;s Tour
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                      Sales, category &amp; item performance analytics
                    </li>
                  </ul>
                  <Link href="/register?plan=PRO" className="block">
                    <Button className="w-full">Register with Pro</Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-16 border-b border-[#E6DCCF] bg-[#FCF9F4]">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight text-center mb-8">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-[#E6DCCF] bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between px-5 py-4 text-left font-medium text-[#1C1917] hover:bg-[#FCF9F4] cursor-pointer"
                    >
                      <span className="text-sm sm:text-base">{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#6B635B] transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-[#57534E] leading-relaxed border-t border-[#E6DCCF]/60 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Partner Inquiry */}
        <section className="py-16 bg-white">
          <div className="mx-auto max-w-2xl px-4 sm:px-6">
            <Card className="bg-[#FCF9F4]">
              <CardHeader>
                <CardTitle className="text-2xl">Partner With SwaadSetu</CardTitle>
                <p className="text-sm text-[#6B635B]">
                  Send us a quick question or proceed directly to Register Restaurant.
                </p>
              </CardHeader>
              <CardContent>
                {contactSubmitted ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-[#15803D] space-y-3">
                    <p className="font-semibold">Thank you, {contactName}!</p>
                    <p>Your inquiry for {contactRestaurant} has been noted.</p>
                    <Link href="/register">
                      <Button size="sm">Proceed to Register Restaurant</Button>
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleInquiry} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="inq-name">Your Name</Label>
                        <Input
                          id="inq-name"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="inq-email">Work Email</Label>
                        <Input
                          id="inq-email"
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="inq-rest">Restaurant Name</Label>
                      <Input
                        id="inq-rest"
                        value={contactRestaurant}
                        onChange={(e) => setContactRestaurant(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="inq-msg">Notes</Label>
                      <Textarea
                        id="inq-msg"
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                      />
                    </div>
                    <Button type="submit">Send Inquiry</Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#E6DCCF] bg-[#FCF9F4] py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2 font-bold text-[#1C1917]">
              <UtensilsCrossed className="h-4 w-4 text-[#9A3412]" />
              <span>SwaadSetu</span>
            </div>
            <p className="mt-1 text-xs text-[#6B635B]">
              Har Table Par, Ek Naya Swaad Experience · Digital Dining &amp; Kitchen Operations
            </p>
          </div>
          <div className="flex gap-5 text-xs font-medium text-[#57534E]">
            <Link href="/register" className="hover:text-[#9A3412]">
              Register Restaurant
            </Link>
            <Link href="/login" className="hover:text-[#9A3412]">
              Partner Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

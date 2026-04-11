/**
 * Clockee Landing Page
 *
 * Pixel-perfect design inspired by VitePlus.dev
 * Built exclusively with shadcn/ui components
 */

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Rocket,
  Check,
  Zap,
  Shield,
  Code2,
  Terminal,
  Clock,
  Calendar,
  Users,
  MessageSquare,
  BarChart3,
  Settings,
  ChevronRight,
  Star,
  ArrowRight,
  ZapIcon,
} from "lucide-react";
import { Link } from "react-router";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* ==================== HERO SECTION ==================== */}
      <section className="container relative mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="mx-auto max-w-4xl text-center">
          {/* Logo Badge */}
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border bg-muted/50 px-4 py-1.5 text-sm font-medium">
            <Rocket className="h-4 w-4 text-primary" />
            <span>The Unified Platform for Business Management</span>
          </div>

          {/* Main Headline */}
          <h1 className="mb-6 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-6xl lg:text-7xl">
            Clockee
          </h1>

          {/* Subheadline */}
          <p className="mb-10 text-xl text-muted-foreground sm:text-2xl">
            Manage appointments, customers, and communications with one powerful
            platform.
          </p>

          {/* CTA Buttons */}
          <div className="mb-16 flex flex-wrap items-center justify-center gap-4">
            <Button size="lg" className="text-base px-8">
              <Link to="/auth/sign-in">Get Started</Link>
            </Button>
            <Button size="lg" variant="outline" className="text-base px-8">
              <Link to="/guide">Read Documentation</Link>
            </Button>
          </div>

          {/* Quick Start Section */}
          <Card className="mx-auto max-w-2xl text-left">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Quick Start</CardTitle>
              <CardDescription>
                Install Clockee and start managing your business in minutes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="rounded-lg bg-muted p-4 font-mono text-sm">
                  <div className="mb-2 text-muted-foreground">
                    # Install Clockee CLI
                  </div>
                  <div className="flex items-center justify-between">
                    <code className="text-primary">
                      curl -fsSL https://clockee.dev/install | bash
                    </code>
                    <Button variant="ghost" size="sm" className="h-8 shrink-0">
                      Copy
                    </Button>
                  </div>
                </div>

                <div className="rounded-lg bg-muted p-4 font-mono text-sm">
                  <div className="mb-2 text-muted-foreground">
                    # Start development server
                  </div>
                  <div className="flex items-center justify-between">
                    <code className="text-primary">clockee dev</code>
                    <Button variant="ghost" size="sm" className="h-8 shrink-0">
                      Copy
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ==================== FEATURES SECTION ==================== */}
      <section className="border-t bg-muted/30 py-24">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center mb-16">
            <Badge variant="secondary" className="mb-4">
              Everything you need
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
              One platform for your entire business
            </h2>
            <p className="text-lg text-muted-foreground">
              Clockee unifies your entire business workflow into a single,
              powerful platform.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Feature 1 */}
            <Card className="relative overflow-hidden">
              <CardHeader>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <Calendar className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>Smart Scheduling</CardTitle>
                <CardDescription>
                  Automated appointment booking with intelligent availability
                  management
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Feature 2 */}
            <Card className="relative overflow-hidden">
              <CardHeader>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>Customer Management</CardTitle>
                <CardDescription>
                  Complete CRM with customer profiles, history, and preferences
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Feature 3 */}
            <Card className="relative overflow-hidden">
              <CardHeader>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <MessageSquare className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>AI Conversations</CardTitle>
                <CardDescription>
                  Intelligent chatbots and automated customer communications
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Feature 4 */}
            <Card className="relative overflow-hidden">
              <CardHeader>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <BarChart3 className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>Analytics & Reports</CardTitle>
                <CardDescription>
                  Real-time insights and comprehensive business analytics
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Feature 5 */}
            <Card className="relative overflow-hidden">
              <CardHeader>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <Settings className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>Integrations</CardTitle>
                <CardDescription>
                  Connect with your favorite tools and services seamlessly
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Feature 6 */}
            <Card className="relative overflow-hidden">
              <CardHeader>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <Shield className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>Enterprise Security</CardTitle>
                <CardDescription>
                  Bank-level security with compliance and data protection
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* ==================== FEATURES TABS ==================== */}
      <section className="py-24">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center mb-16">
            <Badge variant="outline" className="mb-4">
              Powerful Features
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
              Built for modern businesses
            </h2>
          </div>

          <Tabs defaultValue="dev" className="mx-auto max-w-5xl">
            <TabsList className="grid w-full grid-cols-4 mb-8">
              <TabsTrigger value="dev">Scheduling</TabsTrigger>
              <TabsTrigger value="check">Customers</TabsTrigger>
              <TabsTrigger value="test">Analytics</TabsTrigger>
              <TabsTrigger value="run">Integrations</TabsTrigger>
            </TabsList>

            <TabsContent value="dev">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <Clock className="h-6 w-6" />
                    Smart Scheduling
                  </CardTitle>
                  <CardDescription>
                    Automated appointment management with intelligent features
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-3">
                    {[
                      "Real-time availability updates",
                      "Automated reminders and notifications",
                      "Multi-location support",
                      "Staff scheduling and management",
                    ].map((item, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-5 w-5 text-green-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="check">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <Users className="h-6 w-6" />
                    Customer Management
                  </CardTitle>
                  <CardDescription>
                    Complete customer relationship management
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-3">
                    {[
                      "Unified customer profiles",
                      "Interaction history tracking",
                      "Preferences and notes",
                      "Segmentation and tagging",
                    ].map((item, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-5 w-5 text-green-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="test">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <BarChart3 className="h-6 w-6" />
                    Analytics & Reporting
                  </CardTitle>
                  <CardDescription>
                    Data-driven insights for better decisions
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-3">
                    {[
                      "Real-time dashboards",
                      "Custom report builder",
                      "Performance metrics",
                      "Trend analysis",
                    ].map((item, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-5 w-5 text-green-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="run">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <Code2 className="h-6 w-6" />
                    Integrations & API
                  </CardTitle>
                  <CardDescription>
                    Connect with your existing tools
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-3">
                    {[
                      "RESTful API",
                      "Webhook support",
                      "Third-party integrations",
                      "Custom workflows",
                    ].map((item, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-5 w-5 text-green-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </section>

      {/* ==================== STATS SECTION ==================== */}
      <section className="border-t border-b py-16">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Active Businesses", value: "1,000+" },
              { label: "Appointments Monthly", value: "50,000+" },
              { label: "Customer Satisfaction", value: "98%" },
              { label: "Uptime SLA", value: "99.9%" },
            ].map((stat, i) => (
              <div key={i} className="text-center">
                <div className="mb-2 text-4xl font-bold">{stat.value}</div>
                <div className="text-sm text-muted-foreground">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== TERMINAL/CLI SECTION ==================== */}
      <section className="py-24">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 items-center">
            <div>
              <Badge variant="outline" className="mb-4">
                Developer Experience
              </Badge>
              <h2 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
                Built for developers, loved by businesses
              </h2>
              <p className="mb-8 text-lg text-muted-foreground">
                Clockee provides a powerful CLI and API that makes integration
                seamless. Focus on building your business, not managing tools.
              </p>
              <ul className="space-y-4 mb-8">
                {[
                  "One command to rule them all",
                  "Automated workflows",
                  "Extensible plugin system",
                  "Comprehensive documentation",
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                      <Check className="h-4 w-4 text-primary" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button>
                <Link to="/guide">
                  View Documentation
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>

            {/* Terminal Preview */}
            <Card className="overflow-hidden">
              <CardHeader className="bg-muted/50 pb-3 border-b">
                <div className="flex items-center gap-2">
                  <Terminal className="h-5 w-5" />
                  <CardTitle className="text-base">Terminal</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="bg-zinc-950 p-6 font-mono text-sm text-zinc-300">
                  <div className="mb-4">
                    <span className="text-green-400">$</span> clockee init
                    my-business
                  </div>
                  <div className="mb-2 text-zinc-500">
                    ✓ Project created successfully
                  </div>
                  <div className="mb-4">
                    <span className="text-green-400">$</span> cd my-business
                  </div>
                  <div className="mb-2">
                    <span className="text-green-400">$</span> clockee dev
                  </div>
                  <div className="mb-2 text-zinc-500">
                    ✓ Starting development server...
                  </div>
                  <div className="mb-2 text-blue-400">
                    ➜ Local: http://localhost:3000
                  </div>
                  <div className="text-blue-400">
                    ➜ Network: http://192.168.1.100:3000
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* ==================== SECURITY SECTION ==================== */}
      <section className="border-t bg-muted/30 py-24">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center mb-16">
            <Badge variant="secondary" className="mb-4">
              Security First
            </Badge>
            <h2 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
              Enterprise-grade security
            </h2>
            <p className="text-lg text-muted-foreground">
              Your data is protected with industry-leading security measures
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Shield,
                title: "Data Encryption",
                description:
                  "End-to-end encryption for all data in transit and at rest",
              },
              {
                icon: Check,
                title: "Compliance",
                description: "GDPR, HIPAA, and SOC 2 compliant infrastructure",
              },
              {
                icon: Users,
                title: "Access Control",
                description:
                  "Role-based permissions and multi-factor authentication",
              },
            ].map((feature, i) => (
              <Card key={i} className="text-center">
                <CardHeader>
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== CTA SECTION ==================== */}
      <section className="py-24">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Card className="mx-auto max-w-4xl bg-gradient-to-br from-primary/10 to-primary/5">
            <CardContent className="py-16 text-center">
              <h2 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
                Ready to transform your business?
              </h2>
              <p className="mb-8 text-lg text-muted-foreground max-w-2xl mx-auto">
                Join thousands of businesses using Clockee to manage
                appointments, customers, and communications all in one place.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <Button size="lg" className="text-base px-8">
                  <Link to="/auth/sign-up">
                    Start Free Trial
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="text-base px-8">
                  <Link to="/contact">Contact Sales</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ==================== FOOTER ==================== */}
      <footer className="border-t py-16">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 mb-12">
            <div>
              <h3 className="mb-4 text-lg font-semibold">Product</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li>
                  <Link to="/features" className="hover:text-foreground">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-foreground">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link to="/integrations" className="hover:text-foreground">
                    Integrations
                  </Link>
                </li>
                <li>
                  <Link to="/changelog" className="hover:text-foreground">
                    Changelog
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold">Resources</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li>
                  <Link to="/docs" className="hover:text-foreground">
                    Documentation
                  </Link>
                </li>
                <li>
                  <Link to="/api" className="hover:text-foreground">
                    API Reference
                  </Link>
                </li>
                <li>
                  <Link to="/guides" className="hover:text-foreground">
                    Guides
                  </Link>
                </li>
                <li>
                  <Link to="/support" className="hover:text-foreground">
                    Support
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold">Company</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li>
                  <Link to="/about" className="hover:text-foreground">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/blog" className="hover:text-foreground">
                    Blog
                  </Link>
                </li>
                <li>
                  <Link to="/careers" className="hover:text-foreground">
                    Careers
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-foreground">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold">Legal</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li>
                  <Link to="/privacy" className="hover:text-foreground">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-foreground">
                    Terms
                  </Link>
                </li>
                <li>
                  <Link to="/security" className="hover:text-foreground">
                    Security
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <Separator className="mb-8" />

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} Clockee Inc. All rights reserved.
            </p>
            <div className="flex items-center gap-6">
              <a
                href="https://github.com/clockee"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground"
              >
                <ZapIcon className="h-5 w-5" />
              </a>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                <span>10k+ on GitHub</span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

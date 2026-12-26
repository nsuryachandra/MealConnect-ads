import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChefHat,
  ClipboardCheck,
  Clock,
  CookingPot,
  Globe2,
  HandHeart,
  HeartHandshake,
  Hourglass,
  Leaf,
  MapPin,
  Menu,
  Send,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { BowlArt, DonationBag, HeroArt, ImpactArt } from '../components/Art';
import {
  AnimatedCheck,
  CountUp,
  EASE_CLAY,
  MagneticButton,
  ScrollProgressBar,
  SpotlightTiltCard,
  SPRING_SNAPPY,
  SPRING_TACTILE,
} from '../components/Motion';
import { api } from '../lib/api';
import { fmtNumber } from '../lib/format';

const NAV_ITEMS = [
  { href: '#why', label: 'Why it matters' },
  { href: '#how', label: 'How it works' },
  { href: '#preview', label: 'Workspace' },
  { href: '#partners', label: 'For partners' },
  { href: '#join', label: 'Join us' },
];

const CLOCK_STAGES = [
  {
    id: 'prepared',
    label: 'Prepared',
    badgeClass: 'badge-available',
    badgeText: 'Fresh batch ready',
    timeLeft: '4h+ window',
    title: 'Kitchen logs surplus in under a minute',
    desc: 'Portions, storage notes, allergens and a realistic pickup deadline are published immediately to nearby verified NGOs.',
    icon: CookingPot,
  },
  {
    id: 'listed',
    label: 'Listed',
    badgeClass: 'badge-reserved',
    badgeText: 'Matching requests',
    timeLeft: '2h 30m left',
    title: 'NGOs request exactly what their service needs',
    desc: 'Community kitchens see distance, portions remaining and deadline, submitting requests tagged by urgency.',
    icon: Send,
  },
  {
    id: 'expiring',
    label: 'Expiring soon',
    badgeClass: 'badge-expiring',
    badgeText: 'Priority boosted',
    timeLeft: '55 min left',
    title: 'Amber alerts lift the listing to the top',
    desc: 'As time narrows, MealConnect surfaces the listing higher in NGO discovery and highlights urgent requests for fast approval.',
    icon: Clock,
  },
  {
    id: 'lastcall',
    label: 'Last call',
    badgeClass: 'badge-cancelled',
    badgeText: 'Final handover window',
    timeLeft: '18 min left',
    title: 'Red warning locks focus on immediate collection',
    desc: 'Both sides see the active collection queue clearly so approved portions are picked up before the freshness deadline passes.',
    icon: AlertTriangle,
  },
];

export default function Landing() {
  const rootRef = useRef(null);
  const [stats, setStats] = useState(null);
  const [statsReady, setStatsReady] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewRole, setPreviewRole] = useState('provider');
  const [acceptedPreview, setAcceptedPreview] = useState(false);
  const [clockStage, setClockStage] = useState(2);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get('/stats')
      .then((data) => {
        if (active && data && data.stats) {
          setStats(data.stats);
          setStatsReady(true);
        }
      })
      .catch(() => {
        if (active) setStatsReady(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    let cancelled = false;
    let ctx;
    let cleanupParallax;

    Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
      .then(([gsapModule, triggerModule]) => {
        if (cancelled) return;
        const gsap = gsapModule.gsap || gsapModule.default;
        const ScrollTrigger = triggerModule.ScrollTrigger || triggerModule.default;
        gsap.registerPlugin(ScrollTrigger);

        ctx = gsap.context(() => {
          // Nav pill entrance
          gsap.from('.land-nav-inner', {
            y: -18,
            opacity: 0,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });

          // Hero choreography timeline
          const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
          heroTl
            .from('.hero-copy > *', {
              y: 26,
              opacity: 0,
              duration: 0.8,
              stagger: 0.085,
              clearProps: 'transform,opacity',
            })
            .from(
              '.land-hero-art .hero-plate',
              {
                y: 32,
                scale: 0.92,
                opacity: 0,
                duration: 0.95,
                clearProps: 'opacity',
              },
              0.14
            )
            .from(
              '.hero-float',
              {
                y: 20,
                scale: 0.84,
                opacity: 0,
                duration: 0.65,
                stagger: 0.1,
                ease: 'back.out(1.6)',
                clearProps: 'opacity,scale',
              },
              0.38
            );

          // Brush underline draw-in
          const underline = rootRef.current?.querySelector('.hero-hl svg path');
          if (underline) {
            const len = underline.getTotalLength();
            gsap.set(underline, { strokeDasharray: len, strokeDashoffset: len });
            heroTl.to(
              underline,
              { strokeDashoffset: 0, duration: 0.85, ease: 'power2.out' },
              0.45
            );
          }

          // Ambient gentle float on plate and badges
          gsap.utils.toArray('.hero-float').forEach((element, index) => {
            gsap.to(element, {
              y: index % 2 === 0 ? -9 : 8,
              duration: 3.2 + index * 0.45,
              yoyo: true,
              repeat: -1,
              ease: 'sine.inOut',
              delay: 0.9 + index * 0.2,
            });
          });
          gsap.to('.hero-plate', {
            y: -8,
            duration: 4.2,
            yoyo: true,
            repeat: -1,
            ease: 'sine.inOut',
            delay: 0.8,
          });
          gsap.to('.hero-orbit', {
            rotation: 360,
            duration: 44,
            repeat: -1,
            ease: 'none',
          });

          // Scroll-scrubbed depth parallax on hero artwork
          gsap.to('.land-hero-art', {
            y: -38,
            scale: 0.96,
            ease: 'none',
            scrollTrigger: {
              trigger: '.land-hero',
              start: 'top top',
              end: 'bottom top',
              scrub: 1.1,
            },
          });

          // Stats strip wave reveal
          gsap.from('.land-stats-bar .ls-item', {
            y: 26,
            opacity: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.land-stats-bar', start: 'top 90%', once: true },
          });

          // Generic section head reveals
          gsap.utils.toArray('.land-section-head.land-reveal').forEach((element) => {
            gsap.from(element, {
              y: 34,
              opacity: 0,
              duration: 0.8,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: { trigger: element, start: 'top 88%', once: true },
            });
          });

          // Problem panel copy + 2x2 cards stagger
          gsap.from('.problem-copy', {
            y: 32,
            opacity: 0,
            duration: 0.8,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.problem-panel', start: 'top 86%', once: true },
          });
          gsap.from('.problem-grid .problem-card', {
            y: 30,
            scale: 0.96,
            opacity: 0,
            duration: 0.7,
            stagger: 0.09,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.problem-grid', start: 'top 86%', once: true },
          });

          // 3-step flow cards stagger
          gsap.from('.flow-grid .flow-card', {
            y: 36,
            scale: 0.96,
            opacity: 0,
            duration: 0.75,
            stagger: 0.11,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.flow-grid', start: 'top 86%', once: true },
          });

          // Interactive preview section reveal
          gsap.from('.preview-shell', {
            y: 36,
            opacity: 0,
            duration: 0.8,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.preview-shell', start: 'top 86%', once: true },
          });

          // Split partner cards opposite entrance
          gsap.from('.audience-card.provider', {
            x: -28,
            y: 24,
            opacity: 0,
            duration: 0.8,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.split-section', start: 'top 86%', once: true },
          });
          gsap.from('.audience-card.ngo', {
            x: 28,
            y: 24,
            opacity: 0,
            duration: 0.8,
            delay: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.split-section', start: 'top 86%', once: true },
          });

          // Clock timeline progressive line draw + sequential nodes
          const clockTl = gsap.timeline({
            scrollTrigger: { trigger: '.clock-panel', start: 'top 85%', once: true },
          });
          clockTl
            .from('.clock-panel', {
              y: 34,
              opacity: 0,
              duration: 0.75,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            })
            .from(
              '.clock-rail .clock-line',
              {
                scaleX: 0,
                transformOrigin: 'left center',
                duration: 0.85,
                ease: 'power2.out',
              },
              '-=0.35'
            )
            .from(
              '.clock-rail .clock-node',
              {
                scale: 0.65,
                y: 12,
                opacity: 0,
                duration: 0.45,
                stagger: 0.1,
                ease: 'back.out(1.7)',
                clearProps: 'transform,opacity',
              },
              '-=0.65'
            );

          // Final CTA card reveal
          gsap.from('.final-card', {
            y: 40,
            scale: 0.97,
            opacity: 0,
            duration: 0.85,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.final-card', start: 'top 88%', once: true },
          });
          gsap.from('.final-art svg', {
            scale: 0.85,
            rotate: -6,
            opacity: 0,
            duration: 0.9,
            delay: 0.15,
            ease: 'back.out(1.4)',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: '.final-card', start: 'top 88%', once: true },
          });

          // Interactive desktop cursor parallax in hero
          const heroSection = rootRef.current?.querySelector('.land-hero');
          if (heroSection && window.matchMedia('(pointer: fine)').matches) {
            const plateX = gsap.quickTo('.hero-plate', 'x', { duration: 0.7, ease: 'power3.out' });
            const plateY = gsap.quickTo('.hero-plate', 'y', { duration: 0.7, ease: 'power3.out' });
            const f1X = gsap.quickTo('.hero-float.f1', 'x', { duration: 0.55, ease: 'power3.out' });
            const f1Y = gsap.quickTo('.hero-float.f1', 'y', { duration: 0.55, ease: 'power3.out' });
            const f2X = gsap.quickTo('.hero-float.f2', 'x', { duration: 0.6, ease: 'power3.out' });
            const f2Y = gsap.quickTo('.hero-float.f2', 'y', { duration: 0.6, ease: 'power3.out' });
            const f3X = gsap.quickTo('.hero-float.f3', 'x', { duration: 0.5, ease: 'power3.out' });
            const f3Y = gsap.quickTo('.hero-float.f3', 'y', { duration: 0.5, ease: 'power3.out' });

            const onMove = (event) => {
              const rect = heroSection.getBoundingClientRect();
              const nx = (event.clientX - rect.left) / rect.width - 0.5;
              const ny = (event.clientY - rect.top) / rect.height - 0.5;
              plateX(nx * 16);
              plateY(ny * 12);
              f1X(nx * -24);
              f1Y(ny * -18);
              f2X(nx * 26);
              f2Y(ny * -14);
              f3X(nx * -20);
              f3Y(ny * 18);
            };
            const onLeave = () => {
              plateX(0);
              plateY(0);
              f1X(0);
              f1Y(0);
              f2X(0);
              f2Y(0);
              f3X(0);
              f3Y(0);
            };
            heroSection.addEventListener('mousemove', onMove);
            heroSection.addEventListener('mouseleave', onLeave);
            cleanupParallax = () => {
              heroSection.removeEventListener('mousemove', onMove);
              heroSection.removeEventListener('mouseleave', onLeave);
            };
          }
        }, rootRef);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (cleanupParallax) cleanupParallax();
      if (ctx) ctx.revert();
    };
  }, []);

  const orgs = stats ? (stats.providers || 0) + (stats.ngos || 0) : null;
  const activeClock = CLOCK_STAGES[clockStage];
  const ActiveClockIcon = activeClock.icon;

  return (
    <div className="landing" ref={rootRef}>
      <ScrollProgressBar />
      <header className={`land-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="container">
          <div className="land-nav-inner">
            <Link to="/" className="land-brand" aria-label="MealConnect home">
              <Logo size={32} />
              <span className="brand-word">
                Meal<span>Connect</span>
              </span>
            </Link>
            <LayoutGroup id="land-nav">
              <nav
                className="land-links"
                aria-label="Landing navigation"
                onMouseLeave={() => setHoveredNav(null)}
              >
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="land-link-item"
                    onMouseEnter={() => setHoveredNav(item.href)}
                  >
                    {hoveredNav === item.href && (
                      <motion.span
                        layoutId="land-nav-pill"
                        className="land-link-pill"
                        transition={SPRING_SNAPPY}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1 }}>{item.label}</span>
                  </a>
                ))}
              </nav>
            </LayoutGroup>
            <div className="land-nav-actions">
              <Link to="/login" className="btn btn-ghost">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Join MealConnect
                <ArrowRight size={15} />
              </Link>
              <button
                type="button"
                className="land-menu-toggle"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                className="land-mobile-drawer"
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={SPRING_SNAPPY}
              >
                <div className="land-mobile-links">
                  {NAV_ITEMS.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
                <div className="land-mobile-cta">
                  <Link
                    to="/login"
                    className="btn btn-secondary"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className="btn btn-primary"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Join MealConnect
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <section className="land-hero">
        <div className="hero-bg-grid" aria-hidden="true" />
        <div className="container">
          <div className="land-hero-grid">
            <div className="hero-copy">
              <span className="hero-kicker">
                <span className="pulse-dot" />
                A second life for good food
              </span>
              <h1 className="hero-title">
                Good food deserves a{' '}
                <span className="hero-hl">
                  second chance.
                  <svg viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true">
                    <path
                      d="M4 11C66 4 178 3 296 7"
                      stroke="var(--peach-deep)"
                      strokeWidth="7"
                      fill="none"
                      strokeLinecap="round"
                      opacity="0.85"
                    />
                  </svg>
                </span>
              </h1>
              <p className="hero-sub">
                MealConnect connects restaurants, bakeries and kitchens with surplus food to nearby
                community organisations, while every portion is still fresh, safe and full of care.
              </p>
              <div className="hero-actions">
                <MagneticButton>
                  <Link to="/register" className="btn btn-primary btn-lg btn-gloss">
                    Start rescuing food
                    <ArrowRight size={17} />
                  </Link>
                </MagneticButton>
                <MagneticButton strength={5}>
                  <a href="#preview" className="btn btn-secondary btn-lg">
                    See how it works
                  </a>
                </MagneticButton>
              </div>
            </div>

            <div className="land-hero-art">
              <div className="hero-aura" aria-hidden="true" />
              <svg className="hero-orbit" viewBox="0 0 520 520" aria-hidden="true">
                <circle
                  cx="260"
                  cy="260"
                  r="242"
                  fill="none"
                  stroke="var(--botanical)"
                  strokeOpacity="0.16"
                  strokeWidth="1.5"
                  strokeDasharray="6 12"
                />
                <circle
                  cx="260"
                  cy="260"
                  r="198"
                  fill="none"
                  stroke="var(--forest)"
                  strokeOpacity="0.08"
                  strokeWidth="1"
                />
              </svg>
              <HeroArt />
              <div className="hero-float f1">
                <span className="hf-icon">
                  <Clock size={17} />
                </span>
                <div>
                  <div className="hf-title">Freshness first</div>
                  <div className="hf-sub">Every listing carries a deadline</div>
                </div>
              </div>
              <div className="hero-float f2 peach">
                <span className="hf-icon">
                  <HandHeart size={17} />
                </span>
                <div>
                  <div className="hf-title">Needs, not guesses</div>
                  <div className="hf-sub">NGOs request exactly what they need</div>
                </div>
              </div>
              <div className="hero-float f3 butter">
                <span className="hf-icon">
                  <ClipboardCheck size={17} />
                </span>
                <div>
                  <div className="hf-title">Every handover tracked</div>
                  <div className="hf-sub">From accepted request to collected meal</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <a href="#stats" className="hero-scroll-cue" aria-label="Scroll to explore MealConnect">
          <span>Scroll to explore</span>
          <ArrowDown size={13} />
        </a>
      </section>

      <section className="land-stats" id="stats">
        <div className="container">
          <div className="land-stats-bar">
            {statsReady ? (
              <>
                <div className="ls-item">
                  <div className="ls-value">
                    <CountUp value={stats ? stats.completedPortions : 0} formatter={fmtNumber} />
                  </div>
                  <div className="ls-label">portions shared with people</div>
                </div>
                <div className="ls-item">
                  <div className="ls-value">
                    <CountUp value={stats ? stats.completedCollections : 0} formatter={fmtNumber} />
                  </div>
                  <div className="ls-label">completed handovers</div>
                </div>
                <div className="ls-item">
                  <div className="ls-value">
                    <CountUp value={stats ? stats.activeListings : 0} formatter={fmtNumber} />
                  </div>
                  <div className="ls-label">listings ready to collect</div>
                </div>
                <div className="ls-item">
                  <div className="ls-value">
                    <CountUp value={orgs || 0} formatter={fmtNumber} />
                  </div>
                  <div className="ls-label">providers and NGOs at the table</div>
                </div>
              </>
            ) : (
              <>
                <div className="ls-item">
                  <div className="ls-value">&lt; 60s</div>
                  <div className="ls-label">to publish fresh surplus food</div>
                </div>
                <div className="ls-item">
                  <div className="ls-value">Priority</div>
                  <div className="ls-label">urgent community needs rise first</div>
                </div>
                <div className="ls-item">
                  <div className="ls-value">Live clock</div>
                  <div className="ls-label">every portion tracks its window</div>
                </div>
                <div className="ls-item">
                  <div className="ls-value">2-sided</div>
                  <div className="ls-label">shared record from offer to pickup</div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="land-section" id="why">
        <div className="container">
          <div className="land-section-head land-reveal">
            <span className="land-kicker">
              <Sparkles size={14} />
              Why it matters
            </span>
            <h2 className="land-title">
              The food is already made. <span className="soft">The need is already here.</span>
            </h2>
            <p className="land-sub">
              The world does not lack food. It lacks the connection between the kitchens that finish the
              day with surplus and the community organisations that could serve it tonight.
            </p>
          </div>

          <div className="problem-panel">
            <div className="problem-copy clay land-reveal">
              <p>
                Around <b>one third of all food produced</b> is lost or wasted, while hundreds of millions
                of people go hungry. The gap is rarely generosity. It is logistics, timing and trust.
              </p>
              <p>
                A restaurant may have twenty perfectly good portions at closing time and no safe way to
                find the right hands. A community kitchen may be cooking for tomorrow with less than it
                needs. MealConnect closes that gap in minutes, with a shared record that both sides can
                trust.
              </p>
              <p>
                Every rescue is small on its own. Together they turn surplus into supper, reduce waste,
                and keep good food where it belongs: <b>on someone's plate.</b>
              </p>
            </div>

            <div className="problem-grid">
              <div className="problem-card land-reveal">
                <span className="problem-icon">
                  <Globe2 size={18} />
                </span>
                <span className="problem-number">1/3</span>
                <span className="problem-note">
                  of food produced for people is lost or wasted each year, according to the UN.
                </span>
              </div>
              <div className="problem-card warm land-reveal">
                <span className="problem-icon">
                  <HeartHandshake size={18} />
                </span>
                <span className="problem-number">1 in 11</span>
                <span className="problem-note">
                  people worldwide faced hunger in recent UN reporting. Many live close to surplus food.
                </span>
              </div>
              <div className="problem-card deep land-reveal">
                <span className="problem-icon">
                  <Clock size={18} />
                </span>
                <span className="problem-number">Hours</span>
                <span className="problem-note">
                  are all that separate fresh surplus from waste. Time is the real ingredient.
                </span>
              </div>
              <div className="problem-card land-reveal">
                <span className="problem-icon">
                  <Leaf size={18} />
                </span>
                <span className="problem-number">Emissions</span>
                <span className="problem-note">
                  fall when food is eaten instead of decomposing in landfill. Rescue is climate action too.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="land-section" id="how">
        <div className="container">
          <div className="land-section-head center land-reveal">
            <span className="land-kicker">
              <Sparkles size={14} />
              How it works
            </span>
            <h2 className="land-title">
              Three steps. <span className="soft">One shared meal.</span>
            </h2>
            <p className="land-sub">
              A simple flow designed around freshness. Providers share what is ready, NGOs ask for what
              they need, and every handover is recorded until the food reaches people.
            </p>
          </div>

          <div className="flow-grid">
            <SpotlightTiltCard
              className="flow-card clay land-reveal"
              glowColor="rgba(30, 142, 90, 0.14)"
              maxTilt={4}
            >
              <span className="flow-step">01 · SHARE</span>
              <span className="flow-icon">
                <ChefHat size={24} />
              </span>
              <h3>List surplus in under a minute</h3>
              <p>
                Add the food, portions, pickup details and a realistic collection deadline. A photo and a
                short note help NGOs plan the meal they can create.
              </p>
              <span className="flow-tag">
                <Check size={14} /> Photos, allergens and storage included
              </span>
            </SpotlightTiltCard>

            <SpotlightTiltCard
              className="flow-card clay land-reveal"
              glowColor="rgba(249, 168, 96, 0.18)"
              maxTilt={4}
            >
              <span className="flow-step">02 · REQUEST</span>
              <span className="flow-icon">
                <HandHeart size={24} />
              </span>
              <h3>Nearby NGOs ask for what they need</h3>
              <p>
                Community kitchens discover food by category, distance and time remaining, then request
                the portions their service can use. Urgent needs speak first.
              </p>
              <span className="flow-tag">
                <Check size={14} /> Fair, transparent priority for urgent meals
              </span>
            </SpotlightTiltCard>

            <SpotlightTiltCard
              className="flow-card clay land-reveal"
              glowColor="rgba(253, 230, 138, 0.22)"
              maxTilt={4}
            >
              <span className="flow-step">03 · RESCUE</span>
              <span className="flow-icon">
                <ClipboardCheck size={24} />
              </span>
              <h3>Hand over with confidence</h3>
              <p>
                Providers accept in priority order, collections are queued fairly, and both sides see the
                complete history. Nothing is left to memory or chance.
              </p>
              <span className="flow-tag">
                <Check size={14} /> A clear record for every collection
              </span>
            </SpotlightTiltCard>
          </div>
        </div>
      </section>

      <section className="land-section" id="preview">
        <div className="container">
          <div className="land-section-head center land-reveal">
            <span className="land-kicker">
              <Sparkles size={14} />
              Inside MealConnect
            </span>
            <h2 className="land-title">
              Built like a calm kitchen pass. <span className="soft">Not a spreadsheet.</span>
            </h2>
            <p className="land-sub">
              Switch between the provider and NGO view below to see how listings, urgency priority,
              and collection handovers stay effortless.
            </p>
            <LayoutGroup id="land-preview-tabs">
              <div className="preview-tabs" role="tablist" aria-label="Workspace preview role">
                {[
                  { id: 'provider', label: 'Kitchen & Provider view', icon: CookingPot },
                  { id: 'ngo', label: 'NGO & Community view', icon: HandHeart },
                ].map((tab) => {
                  const TabIcon = tab.icon;
                  const active = previewRole === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`preview-tab ${active ? 'active' : ''}`}
                      onClick={() => setPreviewRole(tab.id)}
                    >
                      {active && (
                        <motion.span
                          layoutId="preview-role-pill"
                          className="preview-tab-bg"
                          transition={SPRING_SNAPPY}
                        />
                      )}
                      <span className="preview-tab-label">
                        <TabIcon size={15} />
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>

          <div className="preview-shell clay">
            <AnimatePresence mode="wait">
              {previewRole === 'provider' ? (
                <motion.div
                  key="preview-provider"
                  className="preview-grid"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: EASE_CLAY }}
                >
                  <div className="preview-main-card clay-forest">
                    <div className="preview-card-top">
                      <span className="badge badge-available">Live listing · #MC-204</span>
                      <span className="preview-timer">
                        <Clock size={13} /> 1h 45m left
                      </span>
                    </div>
                    <h3>Warm Vegetable Biryani &amp; Raita</h3>
                    <p className="preview-meta">
                      <MapPin size={14} /> Green Leaf Kitchen · Packed in insulated trays
                    </p>
                    <div className="preview-portion-bar">
                      <div className="spread" style={{ fontSize: '.82rem', marginBottom: 8 }}>
                        <span>{acceptedPreview ? '15 of 40 portions open' : '40 portions available'}</span>
                        <span>{acceptedPreview ? '62% claimed' : 'Ready for requests'}</span>
                      </div>
                      <div className="preview-track">
                        <motion.div
                          className="preview-fill"
                          animate={{ width: acceptedPreview ? '62%' : '18%' }}
                          transition={{ duration: 0.45, ease: EASE_CLAY }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="preview-queue-card">
                    <div className="panel-head">
                      <span className="panel-title">Priority request queue</span>
                      <span className="tiny muted">Sorted by urgency</span>
                    </div>
                    <div className="preview-req-item">
                      <div className="preview-req-top">
                        <span className="urgency urgency-critical">
                          <AlertTriangle size={12} /> Critical
                        </span>
                        <span className="preview-req-org">Hope Bridge Community Kitchen</span>
                        <span className="preview-req-qty">25 portions</span>
                      </div>
                      <p className="preview-req-note">
                        Serving dinner at 7:30 PM — insulated van ready 10 minutes away.
                      </p>
                      <div className="preview-req-actions">
                        <motion.button
                          type="button"
                          className={`btn btn-sm ${acceptedPreview ? 'btn-soft' : 'btn-primary'}`}
                          onClick={() => setAcceptedPreview((v) => !v)}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_SNAPPY}
                        >
                          {acceptedPreview ? (
                            <>
                              <AnimatedCheck size={14} strokeWidth={2.3} /> Accepted &amp; queued
                            </>
                          ) : (
                            <>
                              <Check size={14} /> Accept 25 portions
                            </>
                          )}
                        </motion.button>
                        <span className="tiny muted">Try clicking to preview</span>
                      </div>
                    </div>
                    <div className="preview-req-item subtle">
                      <div className="preview-req-top">
                        <span className="urgency urgency-high">
                          <Clock size={12} /> High
                        </span>
                        <span className="preview-req-org">Sunrise Shelter</span>
                        <span className="preview-req-qty">15 portions</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="preview-ngo"
                  className="preview-grid"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: EASE_CLAY }}
                >
                  <div className="preview-queue-card">
                    <div className="panel-head">
                      <span className="panel-title">Sorted by what expires first</span>
                      <span className="badge badge-expiring">Urgent window</span>
                    </div>
                    <div className="preview-listing-row">
                      <span className="icon-bubble peach">
                        <CookingPot size={18} />
                      </span>
                      <div className="grow">
                        <div className="preview-req-org">Artisan Sourdough &amp; Focaccia</div>
                        <div className="tiny muted">Hearth Bakery · 24 portions · 1.2 km away</div>
                      </div>
                      <span className="countdown danger">
                        <Clock size={13} /> 52 min left
                      </span>
                    </div>
                    <div className="preview-listing-row">
                      <span className="icon-bubble lime">
                        <UtensilsCrossed size={18} />
                      </span>
                      <div className="grow">
                        <div className="preview-req-org">Roasted Herb Chicken &amp; Greens</div>
                        <div className="tiny muted">Cedar Bistro · 30 portions · 2.4 km away</div>
                      </div>
                      <span className="countdown warning">
                        <Clock size={13} /> 2h 10m left
                      </span>
                    </div>
                  </div>

                  <div className="preview-main-card ngo-tone">
                    <div className="preview-card-top">
                      <span className="badge badge-accepted">
                        Collection <span className="mono-code">#COL-88</span>
                      </span>
                      <span className="preview-timer" style={{ color: 'var(--amber)' }}>
                        <ClipboardCheck size={13} /> Confirmed
                      </span>
                    </div>
                    <h3>Handover ready at Green Leaf Kitchen</h3>
                    <p className="preview-meta" style={{ color: 'var(--muted)' }}>
                      <MapPin size={14} /> 25 portions locked for your kitchen · Pickup by 6:45 PM
                    </p>
                    <div className="rail-steps" style={{ marginTop: 18 }}>
                      <div className="rail-step">
                        <span className="rail-dot done" />
                        <span className="rail-line done" />
                      </div>
                      <div className="rail-step">
                        <span className="rail-dot now" />
                        <span className="rail-line" />
                      </div>
                      <div className="rail-step" style={{ flex: '0 0 auto' }}>
                        <span className="rail-dot" />
                      </div>
                    </div>
                    <div className="spread tiny" style={{ color: '#7A6248', fontWeight: 600 }}>
                      <span>Requested</span>
                      <span>Ready for pickup</span>
                      <span>Collected</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      <section className="land-section" id="partners">
        <div className="container">
          <div className="land-section-head land-reveal">
            <span className="land-kicker">
              <HeartHandshake size={14} />
              Built for both sides of the table
            </span>
            <h2 className="land-title">
              One platform. <span className="soft">Two kinds of hero.</span>
            </h2>
          </div>

          <div className="split-section">
            <SpotlightTiltCard
              className="audience-card provider land-reveal"
              glowColor="rgba(217, 245, 227, 0.2)"
              maxTilt={3.5}
            >
              <span className="ac-kicker">
                <CookingPot size={14} />
                For food providers
              </span>
              <h3>Your surplus, met with gratitude.</h3>
              <p>
                Restaurants, bakeries, hotels, cafeterias and caterers can turn end-of-day surplus into
                meaningful community meals instead of waste.
              </p>
              <ul className="audience-list">
                <li>
                  <Check size={15} /> Post a listing in under a minute
                </li>
                <li>
                  <Check size={15} /> Requests organised by urgency and fairness
                </li>
                <li>
                  <Check size={15} /> Clear records of every accepted portion
                </li>
              </ul>
              <div className="ac-footer">
                <MagneticButton strength={5}>
                  <Link to="/register" className="btn btn-soft btn-gloss">
                    Become a provider
                    <ArrowRight size={15} />
                  </Link>
                </MagneticButton>
              </div>
              <div className="ac-art">
                <DonationBag />
              </div>
            </SpotlightTiltCard>

            <SpotlightTiltCard
              className="audience-card ngo land-reveal"
              glowColor="rgba(249, 168, 96, 0.26)"
              maxTilt={3.5}
            >
              <span className="ac-kicker">
                <HandHeart size={14} />
                For NGOs and community kitchens
              </span>
              <h3>Fresh food, close by, right on time.</h3>
              <p>
                Find good food that fits your next service, request the portions you can truly use, and
                coordinate collection without a stream of phone calls.
              </p>
              <ul className="audience-list">
                <li>
                  <Check size={15} /> Discover listings sorted by what expires first
                </li>
                <li>
                  <Check size={15} /> Request urgent meals when the line is long
                </li>
                <li>
                  <Check size={15} /> A full history of every meal received
                </li>
              </ul>
              <div className="ac-footer">
                <MagneticButton strength={5}>
                  <Link to="/register" className="btn btn-primary btn-gloss">
                    Join as an NGO
                    <ArrowRight size={15} />
                  </Link>
                </MagneticButton>
              </div>
              <div className="ac-art">
                <BowlArt />
              </div>
            </SpotlightTiltCard>
          </div>
        </div>
      </section>

      <section className="land-section">
        <div className="container">
          <div className="clock-panel clay land-reveal">
            <div className="clock-copy">
              <span className="land-kicker">
                <Hourglass size={14} />
                Every portion has a clock
              </span>
              <h3>The difference between a rescue and waste is often an hour.</h3>
              <p>
                MealConnect treats time as the most important ingredient. Listings show exactly how long
                is left, expiring food rises to the top, and urgent requests are seen first. Both sides
                always know what to do next.
              </p>
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="badge badge-available">
                  <Clock size={12} /> Expiry-aware listings
                </span>
                <span className="badge badge-reserved">
                  <ShieldCheck size={12} /> Reserved portions locked
                </span>
                <span className="badge badge-completed">
                  <Check size={12} /> Completed handovers logged
                </span>
              </div>
            </div>

            <div className="clock-visual">
              <LayoutGroup id="land-clock-rail">
                <div className="clock-rail" role="tablist" aria-label="Freshness timeline stages">
                  <span className="clock-line" aria-hidden="true">
                    <motion.span
                      className="clock-line-progress"
                      animate={{ width: `${(clockStage / (CLOCK_STAGES.length - 1)) * 100}%` }}
                      transition={SPRING_SNAPPY}
                    />
                  </span>
                  {CLOCK_STAGES.map((stage, idx) => {
                    const StageIcon = stage.icon;
                    const active = clockStage === idx;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`clock-node ${active ? 'active' : ''}`}
                        onClick={() => setClockStage(idx)}
                      >
                        <span className="node-dot">
                          {active && (
                            <motion.span
                              layoutId="clock-active-ring"
                              className="node-ring"
                              transition={SPRING_SNAPPY}
                            />
                          )}
                          <StageIcon size={15} style={{ position: 'relative', zIndex: 1 }} />
                        </span>
                        <span className="node-label">{stage.label}</span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeClock.id}
                  className="clock-caption interactive"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={SPRING_TACTILE}
                >
                  <div className="clock-caption-head">
                    <span className={`badge ${activeClock.badgeClass}`}>
                      <ActiveClockIcon size={12} /> {activeClock.badgeText}
                    </span>
                    <span className="tiny muted mono-code">{activeClock.timeLeft}</span>
                  </div>
                  <strong>{activeClock.title}</strong>
                  <span>{activeClock.desc}</span>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      <section className="land-final" id="join">
        <div className="container">
          <div className="final-card clay-forest land-reveal">
            <div>
              <span className="final-kicker">
                <Sparkles size={14} />
                Join the movement
              </span>
              <h2>One shared meal is a small thing. A whole network of them changes a city.</h2>
              <p>
                Whether you cook for hundreds or serve a neighbourhood, there is a place at this table.
                Create an account and help good food find the people who need it.
              </p>
              <div className="final-actions">
                <Link to="/register" className="btn btn-soft btn-lg">
                  Create your account
                  <ArrowRight size={17} />
                </Link>
                <Link
                  to="/login"
                  className="btn btn-lg"
                  style={{ background: 'rgba(255,255,255,.08)', color: '#F3F8EC', border: '1px solid rgba(255,255,255,.22)' }}
                >
                  Sign in
                </Link>
              </div>
            </div>
            <div className="final-art">
              <ImpactArt />
            </div>
          </div>
        </div>
      </section>

      <footer className="land-footer">
        <div className="container">
          <div className="footer-inner">
            <div className="footer-brand">
              <Link to="/" className="land-brand">
                <Logo size={30} />
                <span className="brand-word">
                  Meal<span>Connect</span>
                </span>
              </Link>
              <p>
                A food-rescue platform that connects surplus food with community need, one honest handover
                at a time.
              </p>
            </div>
            <div className="footer-cols">
              <div className="footer-col">
                <span className="footer-heading">Platform</span>
                <a href="#how">How it works</a>
                <a href="#partners">For providers</a>
                <a href="#partners">For NGOs</a>
                <Link to="/register">Create an account</Link>
              </div>
              <div className="footer-col">
                <span className="footer-heading">Community</span>
                <span>Food-safety first</span>
                <span>Dignity in every meal</span>
                <span>Zero edible waste</span>
              </div>
              <div className="footer-col">
                <span className="footer-heading">Account</span>
                <Link to="/login">Sign in</Link>
                <Link to="/register">Register</Link>
              </div>
            </div>
          </div>
          <div className="footer-note">
            <span>MealConnect · Food shared with care.</span>
            <span>Built for providers and NGOs working together.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

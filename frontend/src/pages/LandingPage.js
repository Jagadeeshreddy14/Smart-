import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { ArrowRight, Shield, Brain, BarChart3, Users } from "lucide-react";

export default function LandingPage({ user }) {
  const navigate = useNavigate();

  const handleGetStarted = (role) => {
    if (user) {
      navigate(user.role === "candidate" ? "/candidate" : "/recruiter");
    } else {
      navigate("/register", { state: { role } });
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <nav className="fixed top-0 w-full bg-white/80 backdrop-blur-md border-b border-slate-200/50 z-50" data-testid="landing-nav">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="text-2xl font-heading font-bold tracking-tight" data-testid="logo">HirePro</div>
          <div className="flex gap-4">
            {user ? (
              <Button
                onClick={() => navigate(user.role === "candidate" ? "/candidate" : "/recruiter")}
                data-testid="dashboard-btn"
              >
                Dashboard
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => navigate("/login")} data-testid="login-btn">
                  Login
                </Button>
                <Button onClick={() => navigate("/register")} data-testid="register-btn">
                  Get Started
                </Button>
              </>
            )}
          </div>
        </div>
      </nav>

      <section className="pt-32 pb-20 px-6" data-testid="hero-section">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-5xl md:text-7xl font-heading font-bold tracking-tight mb-6" data-testid="hero-title">
              Smart Candidate Assessment Platform
            </h1>
            <p className="text-lg leading-relaxed text-muted-foreground mb-8" data-testid="hero-description">
              AI-powered recruitment with anti-cheat monitoring, intelligent resume matching, and comprehensive analytics.
            </p>
            <div className="flex gap-4">
              <Button
                size="lg"
                onClick={() => handleGetStarted("candidate")}
                className="group"
                data-testid="candidate-cta"
              >
                I'm a Candidate
                <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => handleGetStarted("recruiter")}
                data-testid="recruiter-cta"
              >
                I'm a Recruiter
              </Button>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative"
          >
            <img
              src="https://images.unsplash.com/photo-1758691737158-18ffa31c0a46?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzh8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjBkaXZlcnNlJTIwdGVhbSUyMG1lZXRpbmd8ZW58MHx8fHwxNzY3NTQ3OTM0fDA&ixlib=rb-4.1.0&q=85"
              alt="Professional team"
              className="w-full h-auto border border-slate-200 shadow-lg"
              data-testid="hero-image"
            />
          </motion.div>
        </div>
      </section>

      <section className="py-20 px-6 bg-slate-50" data-testid="features-section">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-heading font-bold tracking-tight mb-12 text-center" data-testid="features-title">
            Powerful Features
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <motion.div
              whileHover={{ y: -4 }}
              className="bg-white p-8 border border-slate-200 shadow-sm"
              data-testid="feature-anti-cheat"
            >
              <Shield className="h-12 w-12 mb-4 text-info" />
              <h3 className="text-2xl font-heading font-semibold mb-3">Anti-Cheat System</h3>
              <p className="text-muted-foreground">Real-time tab switch detection and face monitoring during assessments.</p>
            </motion.div>
            <motion.div
              whileHover={{ y: -4 }}
              className="bg-white p-8 border border-slate-200 shadow-sm"
              data-testid="feature-ai-matching"
            >
              <Brain className="h-12 w-12 mb-4 text-info" />
              <h3 className="text-2xl font-heading font-semibold mb-3">AI Resume Matching</h3>
              <p className="text-muted-foreground">Intelligent skill extraction and job matching with percentage scores.</p>
            </motion.div>
            <motion.div
              whileHover={{ y: -4 }}
              className="bg-white p-8 border border-slate-200 shadow-sm"
              data-testid="feature-analytics"
            >
              <BarChart3 className="h-12 w-12 mb-4 text-info" />
              <h3 className="text-2xl font-heading font-semibold mb-3">Analytics Dashboard</h3>
              <p className="text-muted-foreground">Comprehensive insights on candidates, skills gaps, and hiring funnel.</p>
            </motion.div>
            <motion.div
              whileHover={{ y: -4 }}
              className="bg-white p-8 border border-slate-200 shadow-sm"
              data-testid="feature-recommendations"
            >
              <Users className="h-12 w-12 mb-4 text-info" />
              <h3 className="text-2xl font-heading font-semibold mb-3">Smart Recommendations</h3>
              <p className="text-muted-foreground">AI-powered job and candidate recommendations based on skills.</p>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="py-20 px-6" data-testid="cta-section">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-5xl font-heading font-bold tracking-tight mb-6" data-testid="cta-title">
            Ready to Transform Your Hiring?
          </h2>
          <p className="text-lg text-muted-foreground mb-8" data-testid="cta-description">
            Join hundreds of companies using HirePro for smarter, faster, and more reliable recruitment.
          </p>
          <Button size="lg" onClick={() => handleGetStarted("recruiter")} data-testid="cta-button">
            Start Free Trial
          </Button>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 px-6" data-testid="footer">
        <div className="max-w-7xl mx-auto text-center text-muted-foreground">
          <p>© 2025 HirePro. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
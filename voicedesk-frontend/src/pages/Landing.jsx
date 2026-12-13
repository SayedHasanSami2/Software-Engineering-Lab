
import { Link } from "react-router-dom";
import {
  Mic,
  ShieldCheck,
  MapPin,
  ArrowRight,
  BrainCircuit,
  ClipboardCheck,
  Headphones
} from "lucide-react";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

function Landing() {
  const features = [
    {
      icon: Mic,
      title: "Voice-Based Reporting",
      description:
        "Submit civic complaints using your voice instead of complicated forms."
    },
    {
      icon: BrainCircuit,
      title: "AI-Powered Analysis",
      description:
        "AI helps understand complaints and identify the appropriate category."
    },
    {
      icon: MapPin,
      title: "Location-Based Reporting",
      description:
        "Identify where civic problems are happening for better handling."
    },
    {
      icon: ClipboardCheck,
      title: "Complaint Tracking",
      description:
        "Follow complaint progress and stay informed about updates."
    },
    {
      icon: ShieldCheck,
      title: "Transparent Process",
      description:
        "Keep citizens informed throughout the complaint lifecycle."
    },
    {
      icon: Headphones,
      title: "Accessible Interface",
      description:
        "Make civic reporting easier through a simple interface."
    }
  ];

  return (
    <div className="min-h-screen">

      <Navbar />

      {/* HERO SECTION */}
      <section
        id="home"
        className="bg-linear-to-br from-blue-50 via-white to-indigo-50"
      >
        <div className="max-w-7xl mx-auto px-6 py-24 grid md:grid-cols-2 gap-14 items-center">

          <div>
            <span className="inline-block bg-blue-100 text-blue-700 px-4 py-2 rounded-full text-sm font-semibold">
              SMART CIVIC COMPLAINT MANAGEMENT
            </span>

            <h1 className="text-5xl md:text-6xl font-bold leading-tight mt-7">
              Your Voice Can
              <span className="text-blue-600"> Make a Difference.</span>
            </h1>

            <p className="text-slate-600 text-lg leading-8 mt-6">
              Report civic problems easily using your voice or text.
              VoiceDesk BD uses AI to help connect your complaint
              to the appropriate department.
            </p>

            <div className="flex gap-4 mt-9 flex-wrap">

              <Link
                to="/register"
                className="bg-blue-600 text-white px-7 py-4 rounded-xl font-semibold flex items-center gap-2 hover:bg-blue-700"
              >
                Get Started
                <ArrowRight size={19} />
              </Link>

              <Link
                to="/login"
                className="border border-slate-300 bg-white px-7 py-4 rounded-xl font-semibold hover:bg-slate-50"
              >
                Login
              </Link>

            </div>

            <p className="text-sm text-slate-500 mt-6">
              A simpler way to make your community better.
            </p>
          </div>

          {/* Hero illustration */}
          <div className="relative">

            <div className="bg-blue-600 rounded-3xl p-12 md:p-16 shadow-2xl shadow-blue-200">

              <div className="bg-white/15 rounded-2xl p-10 text-center">

                <div className="bg-white rounded-full w-28 h-28 mx-auto flex items-center justify-center">
                  <Mic size={55} className="text-blue-600" />
                </div>

                <h3 className="text-white text-2xl font-bold mt-7">
                  Speak. Report. Improve.
                </h3>

                <p className="text-blue-100 mt-3">
                  Your voice matters in building better communities.
                </p>

                <div className="bg-white/20 rounded-xl mt-7 p-4">
                  <div className="flex justify-center items-center gap-2">
                    <span className="w-2 h-2 bg-green-300 rounded-full animate-pulse"></span>
                    <span className="text-white text-sm">
                      Voice-enabled civic reporting
                    </span>
                  </div>
                </div>

              </div>

            </div>

          </div>

        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-24 px-6">

        <div className="max-w-7xl mx-auto">

          <div className="text-center max-w-2xl mx-auto">

            <p className="text-blue-600 font-semibold">
              OUR FEATURES
            </p>

            <h2 className="text-4xl font-bold mt-3">
              Making Civic Reporting Easier
            </h2>

            <p className="text-slate-500 mt-5 leading-7">
              VoiceDesk BD combines voice technology, AI
              and complaint tracking to simplify civic reporting.
            </p>

          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-7 mt-14">

            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <div
                  key={feature.title}
                  className="bg-white p-8 rounded-2xl border border-slate-200 hover:shadow-xl hover:-translate-y-1 transition duration-300"
                >

                  <div className="bg-blue-50 w-14 h-14 rounded-xl flex items-center justify-center">
                    <Icon className="text-blue-600" size={28} />
                  </div>

                  <h3 className="text-xl font-bold mt-6">
                    {feature.title}
                  </h3>

                  <p className="text-slate-500 mt-3 leading-7">
                    {feature.description}
                  </p>

                </div>
              );
            })}

          </div>

        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="about" className="bg-slate-100 py-24 px-6">

        <div className="max-w-6xl mx-auto text-center">

          <h2 className="text-4xl font-bold">
            How VoiceDesk Works
          </h2>

          <p className="text-slate-500 mt-4">
            A simple process for reporting civic problems.
          </p>

          <div className="grid md:grid-cols-3 gap-10 mt-16">

            {[
              {
                number: "01",
                title: "Submit Complaint",
                text: "Citizens report problems using voice or text."
              },
              {
                number: "02",
                title: "AI Analysis",
                text: "AI analyzes the complaint and recommends a department."
              },
              {
                number: "03",
                title: "Track Progress",
                text: "Citizens follow the progress of their complaints."
              }
            ].map((step) => (
              <div key={step.number} className="bg-white p-9 rounded-2xl">
                <div className="text-blue-600 text-4xl font-bold">
                  {step.number}
                </div>

                <h3 className="text-xl font-bold mt-5">
                  {step.title}
                </h3>

                <p className="text-slate-500 mt-3 leading-7">
                  {step.text}
                </p>
              </div>
            ))}

          </div>

        </div>
      </section>

      {/* CTA */}
      <section className="bg-blue-700 py-20 px-6 text-center">

        <h2 className="text-3xl md:text-4xl text-white font-bold">
          Ready to Make Your Voice Heard?
        </h2>

        <p className="text-blue-100 mt-4">
          Join VoiceDesk BD and help build better communities.
        </p>

        <Link
          to="/register"
          className="inline-flex items-center gap-2 bg-white text-blue-700 px-8 py-4 rounded-xl font-semibold mt-8 hover:bg-blue-50"
        >
          Create Your Account
          <ArrowRight size={19} />
        </Link>

      </section>

      <Footer />

    </div>
  );
}

export default Landing;

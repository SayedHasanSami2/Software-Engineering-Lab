
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mic, Eye, EyeOff, ArrowLeft } from "lucide-react";

function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: ""
  });

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  }

  function handleSubmit(e) {
    e.preventDefault();

    // Temporary demonstration.
    // Replace with backend authentication later.
    navigate("/citizen-dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">

      <div className="hidden lg:flex w-1/2 bg-blue-700 text-white flex-col justify-center items-center p-16">

        <div className="bg-white/15 p-6 rounded-3xl">
          <Mic size={75} />
        </div>

        <h1 className="text-4xl font-bold mt-8">
          VoiceDesk BD
        </h1>

        <p className="text-blue-100 text-center mt-5 max-w-md leading-8">
          Your voice matters. Access your account to report
          civic problems and track your complaints.
        </p>

      </div>

      <div className="flex-1 flex items-center justify-center p-6">

        <div className="w-full max-w-md">

          <Link to="/" className="flex items-center gap-2 text-slate-500 mb-10">
            <ArrowLeft size={18} />
            Back to Home
          </Link>

          <h2 className="text-3xl font-bold">
            Welcome Back!
          </h2>

          <p className="text-slate-500 mt-3">
            Login to your VoiceDesk account.
          </p>

          <form onSubmit={handleSubmit} className="mt-9 space-y-6">

            <div>
              <label className="block font-medium mb-2">
                Email Address
              </label>

              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="example@email.com"
                className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block font-medium mb-2">
                Password
              </label>

              <div className="relative">

                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 pr-12 outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-3.5 text-slate-500"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>

              </div>
            </div>

            <div className="flex justify-between items-center text-sm">

              <label className="flex items-center gap-2 text-slate-600">
                <input type="checkbox" />
                Remember me
              </label>

              <button type="button" className="text-blue-600">
                Forgot password?
              </button>

            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold hover:bg-blue-700"
            >
              Login
            </button>

          </form>

          <p className="text-center mt-8 text-slate-600">
            Don't have an account?
            <Link to="/register" className="text-blue-600 font-semibold ml-2">
              Register
            </Link>
          </p>

        </div>

      </div>

    </div>
  );
}

export default Login;

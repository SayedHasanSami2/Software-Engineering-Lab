
import { useState } from "react";
import { Link } from "react-router-dom";
import { Mic, ArrowLeft } from "lucide-react";

function Register() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    address: ""
  });

  const [error, setError] = useState("");

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    alert("Frontend registration validation successful!");

    // Backend API integration will be added later.
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-5">

      <div className="max-w-xl mx-auto">

        <Link to="/" className="flex items-center gap-2 text-slate-500 mb-7">
          <ArrowLeft size={18} />
          Back to Home
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 md:p-10">

          <div className="flex items-center gap-3 mb-7">
            <div className="bg-blue-600 p-3 rounded-xl">
              <Mic className="text-white" size={25} />
            </div>

            <div>
              <h1 className="text-xl font-bold">
                VoiceDesk BD
              </h1>
              <p className="text-sm text-slate-500">
                Citizen Registration
              </p>
            </div>
          </div>

          <h2 className="text-3xl font-bold">
            Create Account
          </h2>

          <p className="text-slate-500 mt-2">
            Register to report and track civic complaints.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">

            {[
              { label: "Full Name", name: "fullName", type: "text" },
              { label: "Email Address", name: "email", type: "email" },
              { label: "Phone Number", name: "phone", type: "tel" },
              { label: "Password", name: "password", type: "password" },
              {
                label: "Confirm Password",
                name: "confirmPassword",
                type: "password"
              }
            ].map((field) => (
              <div key={field.name}>

                <label className="block font-medium mb-2">
                  {field.label}
                </label>

                <input
                  type={field.type}
                  name={field.name}
                  value={form[field.name]}
                  onChange={handleChange}
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />

              </div>
            ))}

            <div>
              <label className="block font-medium mb-2">
                Address
              </label>

              <textarea
                name="address"
                value={form.address}
                onChange={handleChange}
                rows="3"
                placeholder="Enter your address"
                className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            {error && (
              <p className="text-red-600 text-sm">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold hover:bg-blue-700"
            >
              Create Account
            </button>

          </form>

          <p className="text-center mt-7 text-slate-600">
            Already have an account?
            <Link to="/login" className="text-blue-600 font-semibold ml-2">
              Login
            </Link>
          </p>

        </div>

      </div>

    </div>
  );
}

export default Register;

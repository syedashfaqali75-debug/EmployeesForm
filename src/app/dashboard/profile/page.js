"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PortalShell from "@/components/PortalShell";
import { useToast } from "@/components/ToastProvider";

export default function ProfilePage() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [emergencyContact, setEmergencyContact] = useState({
    name: "",
    relation: "",
    phone: "",
  });
  const [bankDetails, setBankDetails] = useState({
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    splitPercent: "100%",
  });
  const [dependents, setDependents] = useState([]);

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await fetch("/api/profile", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/");
        return;
      }
      const data = await res.json();
      if (!active) return;
      if (data.employee) {
        setName(data.employee.name || "");
        setPhone(data.employee.phone || "");
        setAddress(data.employee.address || "");
        setEmergencyContact(
          data.employee.emergencyContact || { name: "", relation: "", phone: "" }
        );
        setBankDetails(
          data.employee.bankDetails || {
            bankName: "",
            accountNumber: "",
            ifscCode: "",
            splitPercent: "100%",
          }
        );
        setDependents(data.employee.dependents || []);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [router]);

  function addDependent() {
    setDependents((prev) => [...prev, { name: "", relation: "Spouse", age: "" }]);
  }

  function updateDependent(index, key, value) {
    setDependents((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [key]: value } : item))
    );
  }

  function removeDependent(index) {
    setDependents((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          address,
          emergencyContact,
          bankDetails,
          dependents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error("Update Failed", data?.error || "Could not update profile.");
        return;
      }
      toast.success("Profile Saved", "Personal, emergency, bank, and dependent info updated.");
    } catch {
      toast.error("Network Error", "Unable to save profile.");
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white";

  return (
    <PortalShell
      title="Profile & Personal Info"
      subtitle="Update your personal data, emergency contacts, bank details, and dependents."
    >
      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          Loading profile...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Personal Details */}
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
              Personal Details
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Residential Address
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* Emergency Contacts */}
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
              Emergency Contact
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Contact Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ayesha Ali"
                  value={emergencyContact.name}
                  onChange={(e) =>
                    setEmergencyContact((p) => ({ ...p, name: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Relationship
                </label>
                <input
                  type="text"
                  placeholder="e.g. Parent / Spouse"
                  value={emergencyContact.relation}
                  onChange={(e) =>
                    setEmergencyContact((p) => ({ ...p, relation: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Emergency Phone
                </label>
                <input
                  type="tel"
                  placeholder="9876543210"
                  value={emergencyContact.phone}
                  onChange={(e) =>
                    setEmergencyContact((p) => ({ ...p, phone: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* Bank Details */}
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
              Bank Details &amp; Salary Split
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Bank Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. HDFC Bank"
                  value={bankDetails.bankName}
                  onChange={(e) =>
                    setBankDetails((p) => ({ ...p, bankName: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Account Number
                </label>
                <input
                  type="text"
                  placeholder="XXXX1234"
                  value={bankDetails.accountNumber}
                  onChange={(e) =>
                    setBankDetails((p) => ({ ...p, accountNumber: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  IFSC / Split %
                </label>
                <input
                  type="text"
                  placeholder="HDFC0001234"
                  value={bankDetails.ifscCode}
                  onChange={(e) =>
                    setBankDetails((p) => ({ ...p, ifscCode: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* Dependents */}
          <section className="rounded-3xl border border-slate-200/85 bg-white/90 p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/80">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Dependents</h2>
              <button
                type="button"
                onClick={addDependent}
                className="rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
              >
                + Add Dependent
              </button>
            </div>
            {dependents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No dependents added yet.
              </p>
            ) : (
              <div className="space-y-3">
                {dependents.map((dep, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <input
                      type="text"
                      placeholder="Dependent Name"
                      value={dep.name}
                      onChange={(e) => updateDependent(idx, "name", e.target.value)}
                      className={inputCls}
                    />
                    <input
                      type="text"
                      placeholder="Relation"
                      value={dep.relation}
                      onChange={(e) => updateDependent(idx, "relation", e.target.value)}
                      className={inputCls}
                    />
                    <input
                      type="text"
                      placeholder="Age"
                      value={dep.age}
                      onChange={(e) => updateDependent(idx, "age", e.target.value)}
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={() => removeDependent(idx)}
                      className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Profile Changes"}
            </button>
          </div>
        </form>
      )}
    </PortalShell>
  );
}

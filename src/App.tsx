import { FormEvent, useEffect, useRef, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import { openUrl } from "@tauri-apps/plugin-opener";
import "./App.css";

const API = "https://pyxelplot-backend.onrender.com";
type Png = { name: string; data: string };

async function call(path: string, body?: object) {
  const token = localStorage.getItem("pp_token");
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Please sign in.");
  return data;
}

async function savePng({ name, data }: Png) {
  const path = await save({ defaultPath: name, filters: [{ name: "PNG image", extensions: ["png"] }] });
  if (!path) return; // the user pressed Cancel
  const bytes = Uint8Array.from(atob(data.split(",")[1]), (c) => c.charCodeAt(0));
  await writeFile(path, bytes);
}

export default function App() {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<Png | null>(null);
  const [signup, setSignup] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === "open-help") openUrl("https://pyxelplot.github.io/home/#help");
      if (e.data?.type !== "save-png") return;
      try {
        await call("/auth/me");
      } catch {
        pending.current = e.data;
        setCodeSent(false);
        setMessage("Sign in to download your plan.");
        dialog.current?.showModal();
        return;
      }
      savePng(e.data).catch((err) => alert("Could not save the file: " + err));
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setMessage("Please wait…");
    try {
      if (!codeSent) {
        await call(signup ? "/auth/signup" : "/auth/signin", form);
        setCodeSent(true);
        setMessage("We sent a 6-digit code to your e-mail.");
      } else {
        const result = await call("/auth/verify", form);
        localStorage.setItem("pp_token", result.token);
        dialog.current?.close();
        if (pending.current) await savePng(pending.current);
      }
    } catch (err) {
      setMessage(err instanceof TypeError ? "Cannot reach the server. Try again in a minute." : String((err as Error).message ?? err));
    }
    setBusy(false);
  }

  return (
    <>
      <iframe className="planner" src="/planner/index.html" title="Pyxelplot planner" />
      <dialog ref={dialog}>
        <h2>{codeSent ? "Check your e-mail" : signup ? "Create account" : "Sign in"}</h2>
        <form onSubmit={submit}>
          {signup && !codeSent && <input name="name" placeholder="Your name" />}
          <input name="email" type="email" placeholder="E-mail" required hidden={codeSent} />
          {!codeSent && <input name="password" type="password" placeholder="Password (8+, letters and numbers)" required />}
          {codeSent && <input name="code" inputMode="numeric" maxLength={6} placeholder="6-digit code" required />}
          <button className="main" disabled={busy}>{codeSent ? "Verify code" : "Send code"}</button>
        </form>
        <p role="status">{message}</p>
        <button onClick={() => { setSignup(!signup); setCodeSent(false); setMessage(""); }}>
          {signup ? "I have an account" : "Create account"}
        </button>
        <button onClick={() => dialog.current?.close()}>Close</button>
      </dialog>
    </>
  );
}

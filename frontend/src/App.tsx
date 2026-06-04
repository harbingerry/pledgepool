import { useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, formatEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ACCENT = "#34d399";

const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "title", type: "string" }, { name: "description", type: "string" }, { name: "goal", type: "uint256" }, { name: "durationDays", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "pledge", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "withdraw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "refund", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getCampaign", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "title", type: "string" }, { name: "description", type: "string" }, { name: "goal", type: "uint256" }, { name: "raised", type: "uint256" }, { name: "deadline", type: "uint256" }, { name: "withdrawn", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyBacked", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "getMyCreated", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "totalCampaigns", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "#080b14", color: "#e2e8f0", fontFamily: "Inter,sans-serif", padding: "24px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 },
  title: { fontSize: 24, fontWeight: 700, color: ACCENT },
  tabs: { display: "flex", gap: 8, marginBottom: 24 },
  tab: (a: boolean) => ({ padding: "8px 20px", borderRadius: 8, border: "none", cursor: "pointer", background: a ? ACCENT : "#1e2533", color: a ? "#000" : "#94a3b8", fontWeight: 600 }),
  card: { background: "#111827", borderRadius: 12, padding: 20, marginBottom: 16, border: "1px solid #1e2533" },
  label: { display: "block", fontSize: 13, color: "#94a3b8", marginBottom: 6 },
  input: { width: "100%", background: "#1e2533", border: "1px solid #374151", borderRadius: 8, padding: "10px 14px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" as const, marginBottom: 14 },
  btn: { background: ACCENT, color: "#000", border: "none", borderRadius: 8, padding: "10px 20px", fontWeight: 700, cursor: "pointer", fontSize: 14, marginRight: 8 },
  progress: { height: 8, borderRadius: 4, background: "#1e2533", overflow: "hidden" as const, marginTop: 8 },
};

function CampaignCard({ id }: { id: bigint }) {
  const { address } = useAccount();
  const { data } = useReadContract({ address: ADDR, abi: ABI, functionName: "getCampaign", args: [id] });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading } = useWaitForTransactionReceipt({ hash });
  const [pledgeAmt, setPledgeAmt] = useState("0.01");
  if (!data) return null;
  const [creator, title, description, goal, raised, deadline, withdrawn] = data as [string, string, string, bigint, bigint, bigint, boolean, bigint];
  const pct = goal > 0n ? Math.min(100, Number((raised * 100n) / goal)) : 0;
  const ended = Date.now() / 1000 > Number(deadline);
  const goalMet = raised >= goal;
  const isCreator = address?.toLowerCase() === creator.toLowerCase();
  return (
    <div style={s.card}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span style={{ fontWeight: 700, fontSize: 16 }}>{title}</span>
        <span style={{ fontSize: 12, color: "#64748b" }}>{ended ? "Ended" : `${Math.ceil((Number(deadline) - Date.now() / 1000) / 86400)}d left`}</span>
      </div>
      <div style={{ fontSize: 13, color: "#94a3b8", margin: "6px 0" }}>{description}</div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <span style={{ color: ACCENT }}>{formatEther(raised)} raised</span>
        <span style={{ color: "#64748b" }}>Goal: {formatEther(goal)}</span>
      </div>
      <div style={s.progress}><div style={{ height: "100%", width: `${pct}%`, background: ACCENT, borderRadius: 4 }} /></div>
      <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const }}>
        {!ended && (
          <>
            <input style={{ ...s.input, width: 120, marginBottom: 0 }} value={pledgeAmt} onChange={e => setPledgeAmt(e.target.value)} placeholder="ETH" />
            <button style={{ ...s.btn, opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "pledge", args: [id], value: parseEther(pledgeAmt || "0") })} disabled={isPending || isLoading}>Pledge</button>
          </>
        )}
        {isCreator && goalMet && ended && !withdrawn && (
          <button style={s.btn} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "withdraw", args: [id] })}>Withdraw</button>
        )}
        {!isCreator && ended && !goalMet && (
          <button style={{ ...s.btn, background: "#fb7185" }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "refund", args: [id] })}>Refund</button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const { isConnected } = useAccount();
  const [tab, setTab] = useState<"browse" | "create" | "mine">("browse");
  const [form, setForm] = useState({ title: "", description: "", goal: "1", days: "30" });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: confirming } = useWaitForTransactionReceipt({ hash });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalCampaigns" });
  const { data: created } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyCreated" });
  const { data: backed } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyBacked" });

  const ids = Array.from({ length: Number(total ?? 0) }, (_, i) => BigInt(i)).reverse().slice(0, 10);

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>💧 PledgePool</div>
          <div style={{ fontSize: 13, color: "#64748b" }}>Crowdfund with refund protection • {total?.toString() ?? 0} campaigns</div>
        </div>
        <ConnectButton />
      </div>
      {!isConnected ? <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>Connect wallet to fund or create campaigns</div> : (
        <>
          <div style={s.tabs}>
            {(["browse", "create", "mine"] as const).map(t => <button key={t} style={s.tab(tab === t)} onClick={() => setTab(t)}>{t === "browse" ? "Browse" : t === "create" ? "Create" : "My Campaigns"}</button>)}
          </div>
          {tab === "browse" && <div>{ids.map(id => <CampaignCard key={id.toString()} id={id} />)}</div>}
          {tab === "mine" && (
            <div>
              <h3 style={{ color: "#94a3b8", marginBottom: 12 }}>Created</h3>
              {(created as bigint[])?.map(id => <CampaignCard key={id.toString()} id={id} />) ?? <div style={{ color: "#64748b" }}>None</div>}
              <h3 style={{ color: "#94a3b8", margin: "20px 0 12px" }}>Backed</h3>
              {(backed as bigint[])?.map(id => <CampaignCard key={id.toString()} id={id} />) ?? <div style={{ color: "#64748b" }}>None</div>}
            </div>
          )}
          {tab === "create" && (
            <div style={s.card}>
              <label style={s.label}>Title</label>
              <input style={s.input} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Campaign title..." />
              <label style={s.label}>Description</label>
              <textarea style={{ ...s.input, minHeight: 80, resize: "vertical" as const }} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What are you building?" />
              <label style={s.label}>Goal (ETH)</label>
              <input type="number" style={s.input} value={form.goal} onChange={e => setForm({ ...form, goal: e.target.value })} />
              <label style={s.label}>Duration (days)</label>
              <input type="number" style={s.input} value={form.days} onChange={e => setForm({ ...form, days: e.target.value })} />
              <button style={{ ...s.btn, opacity: (isPending || confirming) ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [form.title, form.description, parseEther(form.goal || "0"), BigInt(form.days || "30")] })} disabled={isPending || confirming}>
                {isPending || confirming ? "Creating..." : "Launch Campaign"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

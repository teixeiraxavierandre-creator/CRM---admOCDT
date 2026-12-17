"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatBRL } from "@/lib/format";

const axis = { fontSize: 12, fill: "#5a6168" };

export function StageChart({ data }: { data: { name: string; count: number; color: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#e1e4e6" />
        <XAxis type="number" allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" width={140} tick={axis} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: "#eef0f1" }}
          formatter={(v) => [`${v} leads`, "Quantidade"]}
          contentStyle={{ borderRadius: 10, border: "1px solid #e1e4e6", fontSize: 13 }}
        />
        <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18}>
          {data.map((d) => <Cell key={d.name} fill={d.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TeamChart({ data }: { data: { name: string; vendido: number; emAberto: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke="#e1e4e6" />
        <XAxis dataKey="name" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => formatBRL(v, { compact: true })} width={72} />
        <Tooltip
          cursor={{ fill: "#eef0f1" }}
          formatter={(v, n) => [formatBRL(Number(v)), n === "vendido" ? "Vendido" : "Em aberto"]}
          contentStyle={{ borderRadius: 10, border: "1px solid #e1e4e6", fontSize: 13 }}
        />
        <Legend formatter={(v) => (v === "vendido" ? "Vendido" : "Em aberto")} wrapperStyle={{ fontSize: 12 }} iconType="circle" />
        <Bar dataKey="vendido" fill="#30b365" radius={[6, 6, 0, 0]} barSize={22} />
        <Bar dataKey="emAberto" fill="#3e8cd2" radius={[6, 6, 0, 0]} barSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({ data }: { data: { month: string; wonValue: number; won: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke="#e1e4e6" />
        <XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => formatBRL(v, { compact: true })} width={72} />
        <Tooltip
          cursor={{ fill: "#eef0f1" }}
          formatter={(v, _n, item) => [`${formatBRL(Number(v))} (${(item.payload as { won: number }).won} vendas)`, "Vendido"]}
          contentStyle={{ borderRadius: 10, border: "1px solid #e1e4e6", fontSize: 13 }}
        />
        <Bar dataKey="wonValue" fill="#30b365" radius={[6, 6, 0, 0]} barSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

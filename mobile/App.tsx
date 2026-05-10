import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Task = {
  id: string;
  title: string;
  owner: string;
  project: string;
  priority: "low" | "medium" | "high";
  source: string;
  due_text?: string;
  due?: string;
  status: "open" | "done" | "cancelled";
};

type Memory = {
  id?: string;
  memory: string;
  memory_type?: string;
};

type Draft = {
  id: string;
  recipient_name?: string;
  to?: string;
  message: string;
  status: "pending" | "approved" | "sent" | "failed";
};

type StartupAction = {
  id: string;
  title: string;
  text: string;
  stage: string;
};

type AlfredState = {
  tasks: Task[];
  memories: Memory[];
  drafts: Draft[];
  startup: StartupAction[];
};

const apiUrl = process.env.EXPO_PUBLIC_ALFRED_API_URL || "";
const userId = process.env.EXPO_PUBLIC_ALFRED_USER_ID || "00000000-0000-0000-0000-000000000001";
const cacheKey = "alfred.production.mobile.cache";

const fallbackState: AlfredState = {
  tasks: [
    {
      id: "local-1",
      title: "Get cement delivery proof from Lotus site",
      owner: "Ramesh",
      project: "Lotus Villas",
      priority: "high",
      source: "Norven",
      due_text: "Today 10:00 AM",
      status: "open",
    },
    {
      id: "local-2",
      title: "Review cash exposure before approving steel advance",
      owner: "You",
      project: "Warehouse",
      priority: "medium",
      source: "Alfred",
      due_text: "Today 4:00 PM",
      status: "open",
    },
  ],
  drafts: [
    {
      id: "draft-1",
      recipient_name: "Ramesh",
      message: "Send cement delivery photo, challan, and unloading status before 10 AM.",
      status: "pending",
    },
  ],
  memories: [
    { memory: "Money risk first, then site protocol gaps." },
    { memory: "Ramesh replies faster before 9:30 AM." },
  ],
  startup: [
    {
      id: "startup-1",
      title: "Fix Norven voice capture reliability",
      text: "Use Agora Cloud Recording before pilots.",
      stage: "Must do",
    },
  ],
};

export default function App() {
  const [tab, setTab] = useState("today");
  const [state, setState] = useState<AlfredState>(fallbackState);
  const [command, setCommand] = useState("");
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");

  const openTasks = useMemo(() => state.tasks.filter((task) => task.status === "open"), [state.tasks]);
  const urgentTasks = useMemo(() => openTasks.filter((task) => task.priority === "high"), [openTasks]);
  const pendingDrafts = useMemo(() => state.drafts.filter((draft) => draft.status === "pending"), [state.drafts]);

  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    if (!apiUrl) return null;
    const response = await fetch(`${apiUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "x-alfred-user-id": userId,
        ...(options.headers || {}),
      },
    });
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const remote = await request("/api/state");
      if (remote) {
        setState(remote);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(remote));
      }
    } catch {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) setState(JSON.parse(cached));
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function speakBrief() {
    const text = [
      "Command brief.",
      `You have ${openTasks.length} open tasks, ${urgentTasks.length} urgent items, and ${pendingDrafts.length} WhatsApp drafts awaiting approval.`,
      urgentTasks[0] ? `First close ${urgentTasks[0].title}.` : "No urgent task is marked.",
      "Recommendation: close money risk and site blockers before new calls.",
    ].join(" ");
    Speech.stop();
    Speech.speak(text, { language: "en-GB", pitch: 0.75, rate: 0.82 });
  }

  async function submitCommand() {
    const text = command.trim();
    if (!text) return;
    setCommand("");

    if (/^(what|why|how|should|guide|advise|explain)/i.test(text)) {
      try {
        const result = await request("/api/chat", {
          method: "POST",
          body: JSON.stringify({ message: text }),
        });
        setAnswer(result?.answer || "");
        if (result?.answer) Speech.speak(result.answer, { language: "en-GB", pitch: 0.78, rate: 0.84 });
      } catch {
        Alert.alert("Alfred", "I could not reach the brain API.");
      }
      return;
    }

    if (/remember/i.test(text)) {
      const memory = text.replace(/remember/gi, "").trim();
      await request("/api/memories", { method: "POST", body: JSON.stringify({ memory }) }).catch(() => null);
      setState((current) => ({ ...current, memories: [{ memory }, ...current.memories] }));
      return;
    }

    const owner = detectOwner(text);
    const task = {
      title: text,
      owner,
      project: /personal/i.test(text) ? "Personal" : "CEO Desk",
      priority: /urgent|today|critical/i.test(text) ? "high" : "medium",
      source: "Alfred",
      due: /tomorrow/i.test(text) ? "Tomorrow" : "Today",
    };
    const created = await request("/api/tasks", { method: "POST", body: JSON.stringify(task) }).catch(() => null);
    setState((current) => ({ ...current, tasks: [created || { ...task, id: `local-${Date.now()}`, status: "open" }, ...current.tasks] as Task[] }));

    if (/ask|tell|send|whatsapp|message/i.test(text)) {
      const draft = { to: owner, message: text };
      const createdDraft = await request("/api/drafts", { method: "POST", body: JSON.stringify(draft) }).catch(() => null);
      setState((current) => ({
        ...current,
        drafts: [createdDraft || { id: `draft-${Date.now()}`, recipient_name: owner, message: text, status: "pending" }, ...current.drafts] as Draft[],
      }));
    }
  }

  async function closeTask(task: Task) {
    const nextStatus = task.status === "open" ? "done" : "open";
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)),
    }));
    await request("/api/tasks", { method: "PATCH", body: JSON.stringify({ id: task.id, status: nextStatus }) }).catch(() => null);
  }

  async function approveDrafts() {
    setState((current) => ({
      ...current,
      drafts: current.drafts.map((draft) => (draft.status === "pending" ? { ...draft, status: "approved" } : draft)),
    }));
    await request("/api/drafts", { method: "POST", body: JSON.stringify({ approveAll: true }) }).catch(() => null);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <Text style={styles.icon}>≡</Text>
        <Text style={styles.logo}>ALFRED</Text>
        <Pressable onPress={speakBrief}><Text style={styles.icon}>◉</Text></Pressable>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        {loading ? <ActivityIndicator color="#ff4b35" /> : null}
        {tab === "today" ? (
          <>
            <Text style={styles.eyebrow}>Active Protocol</Text>
            <Text style={styles.hero}>Today's{"\n"}Command{"\n"}Brief</Text>
            <Text style={styles.sub}>Sir, {urgentTasks.length || "no"} urgent items need attention. Money risk and site execution stay first.</Text>
            <Card title="Alfred Suggests" badge="Critical" danger>
              <Text style={styles.body}>Close pending follow-ups before noon. Do not accept verbal updates where proof is required.</Text>
              <ButtonRow left="Read" right="Approve Drafts" onLeft={speakBrief} onRight={approveDrafts} />
            </Card>
            <Card title="Needs Action" badge={`${openTasks.length} Open`}>
              {openTasks.slice(0, 5).map((task) => <TaskCard key={task.id} task={task} onPress={() => closeTask(task)} />)}
            </Card>
          </>
        ) : null}

        {tab === "tasks" ? (
          <>
            <Text style={styles.eyebrow}>Task Queue</Text>
            <Text style={styles.hero}>Tracked{"\n"}Work</Text>
            {state.tasks.map((task) => <TaskCard key={task.id} task={task} onPress={() => closeTask(task)} />)}
          </>
        ) : null}

        {tab === "memory" ? (
          <>
            <Text style={styles.eyebrow}>Permanent Memory</Text>
            <Text style={styles.hero}>Pattern{"\n"}Bank</Text>
            {state.memories.map((item, index) => <Card key={`${item.memory}-${index}`} title="Memory" badge={item.memory_type || "Stored"}><Text style={styles.body}>{item.memory}</Text></Card>)}
          </>
        ) : null}

        {tab === "startup" ? (
          <>
            <Text style={styles.eyebrow}>Founder Mode</Text>
            <Text style={styles.hero}>Build{"\n"}Norven</Text>
            {state.startup.map((item) => <Card key={item.id} title={item.title} badge={item.stage}><Text style={styles.body}>{item.text}</Text></Card>)}
          </>
        ) : null}

        {tab === "alfred" ? (
          <>
            <Text style={styles.eyebrow}>Ask Alfred</Text>
            <Text style={styles.hero}>Chief{"\n"}of Staff</Text>
            <Card title="Latest Answer" badge="Brain">
              <Text style={styles.body}>{answer || "Ask a question starting with what, why, how, should, guide, advise, or explain."}</Text>
            </Card>
          </>
        ) : null}
      </ScrollView>

      <View style={styles.command}>
        <TextInput
          value={command}
          onChangeText={setCommand}
          placeholder="Ask Alfred..."
          placeholderTextColor="#756d71"
          style={styles.input}
          onSubmitEditing={submitCommand}
        />
        <Pressable style={styles.send} onPress={submitCommand}><Text style={styles.sendText}>›</Text></Pressable>
      </View>

      <View style={styles.tabs}>
        {["today", "tasks", "memory", "startup", "alfred"].map((item) => (
          <Pressable key={item} style={styles.tab} onPress={() => setTab(item)}>
            <Text style={[styles.tabText, tab === item && styles.activeTab]}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

function detectOwner(text: string) {
  const match = text.match(/\b(?:ask|tell|send|remind|message)\s+([A-Z][a-zA-Z]+)/);
  return match?.[1] || "You";
}

function Card({ title, badge, children, danger = false }: { title: string; badge: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <View style={[styles.card, danger && styles.dangerCard]}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={[styles.badge, danger && styles.dangerBadge]}>{badge}</Text>
      </View>
      {children}
    </View>
  );
}

function TaskCard({ task, onPress }: { task: Task; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.task, task.priority === "high" && styles.highTask, task.priority === "low" && styles.lowTask]}>
      <View style={styles.taskHead}>
        <Text style={styles.taskTitle}>{task.title}</Text>
        <Text style={styles.taskBadge}>{task.priority}</Text>
      </View>
      <Text style={styles.body}>{task.project} · {task.owner} · {task.due_text || task.due || "Today"}</Text>
    </Pressable>
  );
}

function ButtonRow({ left, right, onLeft, onRight }: { left: string; right: string; onLeft: () => void; onRight: () => void }) {
  return (
    <View style={styles.buttonRow}>
      <Pressable style={styles.ghostButton} onPress={onLeft}><Text style={styles.buttonText}>{left}</Text></Pressable>
      <Pressable style={styles.primaryButton} onPress={onRight}><Text style={styles.primaryText}>{right}</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#101115" },
  top: { height: 70, paddingHorizontal: 24, borderBottomWidth: 2, borderBottomColor: "#ff4b35", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  icon: { color: "#b9958e", fontSize: 24 },
  logo: { color: "#e8e5e8", fontSize: 27, letterSpacing: 8, fontWeight: "500" },
  content: { flex: 1 },
  contentInner: { padding: 24, paddingBottom: 142 },
  eyebrow: { alignSelf: "flex-start", borderWidth: 1, borderColor: "#ff4b35", color: "#ff4b35", paddingHorizontal: 12, paddingVertical: 8, textTransform: "uppercase", letterSpacing: 1.8, fontSize: 12, fontWeight: "800", marginBottom: 22 },
  hero: { color: "#f4f4f6", fontSize: 52, lineHeight: 54, fontWeight: "800", letterSpacing: -1 },
  sub: { color: "#c7a8a2", fontSize: 18, lineHeight: 27, fontWeight: "500", marginTop: 20, marginBottom: 24 },
  card: { borderWidth: 1, borderColor: "#2d2f36", backgroundColor: "#17181d", padding: 18, marginBottom: 16 },
  dangerCard: { borderColor: "rgba(255,75,53,0.42)", backgroundColor: "#1d1718" },
  cardHead: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginBottom: 12 },
  cardTitle: { color: "#f4f4f6", fontSize: 20, fontWeight: "800", flex: 1 },
  badge: { color: "#d5c5c2", backgroundColor: "#24262d", paddingHorizontal: 8, paddingVertical: 6, fontSize: 10, fontWeight: "800", textTransform: "uppercase" },
  dangerBadge: { color: "#ff4b35", backgroundColor: "rgba(255,75,53,0.12)" },
  body: { color: "#a99a96", fontSize: 13, lineHeight: 20, fontWeight: "500" },
  task: { borderWidth: 1, borderColor: "#2b2d34", borderLeftWidth: 4, borderLeftColor: "#f5b344", backgroundColor: "#14151a", padding: 14, marginBottom: 10 },
  highTask: { borderLeftColor: "#ff4b35" },
  lowTask: { borderLeftColor: "#2bd17e" },
  taskHead: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginBottom: 8 },
  taskTitle: { color: "#f4f4f6", fontSize: 15, lineHeight: 20, fontWeight: "800", flex: 1 },
  taskBadge: { color: "#d5c5c2", fontSize: 10, fontWeight: "800", textTransform: "uppercase" },
  buttonRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  ghostButton: { backgroundColor: "#24262d", paddingHorizontal: 14, minHeight: 42, justifyContent: "center" },
  primaryButton: { backgroundColor: "#ff4b35", paddingHorizontal: 14, minHeight: 42, justifyContent: "center" },
  buttonText: { color: "#c8c2c4", fontWeight: "800" },
  primaryText: { color: "#120d0d", fontWeight: "900" },
  command: { position: "absolute", left: 0, right: 0, bottom: 62, padding: 12, backgroundColor: "rgba(16,17,21,0.96)", borderTopWidth: 1, borderTopColor: "#252730", flexDirection: "row", gap: 8 },
  input: { flex: 1, height: 42, borderWidth: 1, borderColor: "#2f3139", borderRadius: 24, color: "#f4f4f6", paddingHorizontal: 15, backgroundColor: "#15161b" },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#ff4b35", alignItems: "center", justifyContent: "center" },
  sendText: { color: "#130909", fontSize: 28, fontWeight: "900" },
  tabs: { position: "absolute", left: 0, right: 0, bottom: 0, height: 62, borderTopWidth: 1, borderTopColor: "#2b2d34", backgroundColor: "#17181d", flexDirection: "row" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  tabText: { color: "#756d71", fontSize: 10, fontWeight: "800", textTransform: "capitalize" },
  activeTab: { color: "#f0e6e4" },
});

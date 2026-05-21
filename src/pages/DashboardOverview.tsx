import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichNotizen } from '@/lib/enrich';
import type { EnrichedNotizen } from '@/types/enriched';
import type { Kategorien, Notizen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { NotizenDialog } from '@/components/dialogs/NotizenDialog';
import { KategorienDialog } from '@/components/dialogs/KategorienDialog';
import { StatCard } from '@/components/StatCard';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconSearch, IconNote,
  IconTag, IconFlag, IconCalendar, IconFolder,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a0f329c9a19efae4fc81086';
const REPAIR_ENDPOINT = '/claude/build/repair';

const PRIORITY_CONFIG: Record<string, { label: string; className: string; order: number }> = {
  hoch:    { label: 'Hoch',    className: 'bg-red-100 text-red-700 border-red-200',    order: 0 },
  mittel:  { label: 'Mittel',  className: 'bg-amber-100 text-amber-700 border-amber-200', order: 1 },
  niedrig: { label: 'Niedrig', className: 'bg-green-100 text-green-700 border-green-200', order: 2 },
};

const COLOR_MAP: Record<string, string> = {
  rot:    'bg-red-400',
  blau:   'bg-blue-400',
  gruen:  'bg-green-400',
  gelb:   'bg-yellow-400',
  orange: 'bg-orange-400',
  lila:   'bg-purple-400',
  grau:   'bg-gray-400',
};

const COLOR_BORDER: Record<string, string> = {
  rot:    'border-l-red-400',
  blau:   'border-l-blue-400',
  gruen:  'border-l-green-400',
  gelb:   'border-l-yellow-400',
  orange: 'border-l-orange-400',
  lila:   'border-l-purple-400',
  grau:   'border-l-gray-400',
};

export default function DashboardOverview() {
  const {
    kategorien, notizen,
    kategorienMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedNotizen = enrichNotizen(notizen, { kategorienMap });

  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState<string>('alle');
  const [notizenDialogOpen, setNotizenDialogOpen] = useState(false);
  const [editNotiz, setEditNotiz] = useState<EnrichedNotizen | null>(null);
  const [deleteNotiz, setDeleteNotiz] = useState<EnrichedNotizen | null>(null);
  const [kategorienDialogOpen, setKategorienDialogOpen] = useState(false);
  const [editKategorie, setEditKategorie] = useState<Kategorien | null>(null);
  const [deleteKategorie, setDeleteKategorie] = useState<Kategorien | null>(null);
  const [prefillKategorieId, setPrefillKategorieId] = useState<string | null>(null);

  const filteredNotizen = useMemo(() => {
    return enrichedNotizen.filter(n => {
      const q = search.toLowerCase();
      const matchSearch = !q || (
        (n.fields.notiz_titel ?? '').toLowerCase().includes(q) ||
        (n.fields.notiz_inhalt ?? '').toLowerCase().includes(q) ||
        (n.fields.notiz_tags ?? '').toLowerCase().includes(q) ||
        n.notiz_kategorieName.toLowerCase().includes(q)
      );
      const priorityKey = n.fields.notiz_prioritaet?.key ?? '';
      const matchPriority = filterPriority === 'alle' || priorityKey === filterPriority;
      return matchSearch && matchPriority;
    });
  }, [enrichedNotizen, search, filterPriority]);

  // Group by category
  const grouped = useMemo(() => {
    const map = new Map<string, EnrichedNotizen[]>();
    // "Ohne Kategorie" group
    map.set('__none__', []);
    kategorien.forEach(k => map.set(k.record_id, []));
    filteredNotizen.forEach(n => {
      const id = extractRecordId(n.fields.notiz_kategorie) ?? '__none__';
      const bucket = map.get(id) ?? map.get('__none__')!;
      bucket.push(n);
    });
    return map;
  }, [filteredNotizen, kategorien]);

  const hochCount = enrichedNotizen.filter(n => n.fields.notiz_prioritaet?.key === 'hoch').length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCount = enrichedNotizen.filter(n => n.fields.notiz_datum === todayStr).length;

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleCreateNotiz = async (fields: Notizen['fields']) => {
    await LivingAppsService.createNotizenEntry(fields);
    fetchAll();
  };

  const handleUpdateNotiz = async (fields: Notizen['fields']) => {
    if (!editNotiz) return;
    await LivingAppsService.updateNotizenEntry(editNotiz.record_id, fields);
    fetchAll();
  };

  const handleDeleteNotiz = async () => {
    if (!deleteNotiz) return;
    await LivingAppsService.deleteNotizenEntry(deleteNotiz.record_id);
    fetchAll();
    setDeleteNotiz(null);
  };

  const handleCreateKategorie = async (fields: Kategorien['fields']) => {
    await LivingAppsService.createKategorienEntry(fields);
    fetchAll();
  };

  const handleUpdateKategorie = async (fields: Kategorien['fields']) => {
    if (!editKategorie) return;
    await LivingAppsService.updateKategorienEntry(editKategorie.record_id, fields);
    fetchAll();
  };

  const handleDeleteKategorie = async () => {
    if (!deleteKategorie) return;
    await LivingAppsService.deleteKategorienEntry(deleteKategorie.record_id);
    fetchAll();
    setDeleteKategorie(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Meine Notizen</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{notizen.length} Notizen in {kategorien.length} Kategorien</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => { setEditKategorie(null); setKategorienDialogOpen(true); }}>
            <IconFolder size={15} className="mr-1.5 shrink-0" />
            <span className="hidden sm:inline">Kategorie</span>
            <IconPlus size={13} className="ml-1" />
          </Button>
          <Button size="sm" onClick={() => { setEditNotiz(null); setPrefillKategorieId(null); setNotizenDialogOpen(true); }}>
            <IconPlus size={15} className="mr-1.5 shrink-0" />
            Neue Notiz
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Notizen gesamt"
          value={String(notizen.length)}
          description="Alle Einträge"
          icon={<IconNote size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Kategorien"
          value={String(kategorien.length)}
          description="Organisiert"
          icon={<IconTag size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Hohe Priorität"
          value={String(hochCount)}
          description="Dringend"
          icon={<IconFlag size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Heute fällig"
          value={String(todayCount)}
          description={todayStr}
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <IconSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
          <Input
            placeholder="Notizen durchsuchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {['alle', 'hoch', 'mittel', 'niedrig'].map(p => (
            <button
              key={p}
              onClick={() => setFilterPriority(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                filterPriority === p
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-muted-foreground border-border hover:bg-muted'
              }`}
            >
              {p === 'alle' ? 'Alle' : (PRIORITY_CONFIG[p]?.label ?? p)}
            </button>
          ))}
        </div>
      </div>

      {/* Kanban: grouped by category */}
      <div className="space-y-6">
        {kategorien.map(kat => {
          const notes = grouped.get(kat.record_id) ?? [];
          const colorKey = kat.fields.kategorie_farbe?.key ?? 'grau';
          const dotClass = COLOR_MAP[colorKey] ?? 'bg-gray-400';
          return (
            <div key={kat.record_id} className="space-y-2">
              {/* Category header */}
              <div className="flex items-center gap-2 group">
                <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`} />
                <h2 className="font-semibold text-sm text-foreground truncate min-w-0">
                  {kat.fields.kategorie_name ?? '—'}
                </h2>
                <Badge variant="secondary" className="text-xs shrink-0">{notes.length}</Badge>
                {kat.fields.kategorie_beschreibung && (
                  <span className="text-xs text-muted-foreground truncate min-w-0 hidden sm:block">
                    {kat.fields.kategorie_beschreibung}
                  </span>
                )}
                <div className="flex gap-1 ml-auto shrink-0">
                  <button
                    onClick={() => { setPrefillKategorieId(kat.record_id); setEditNotiz(null); setNotizenDialogOpen(true); }}
                    className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Notiz in dieser Kategorie erstellen"
                  >
                    <IconPlus size={14} />
                  </button>
                  <button
                    onClick={() => { setEditKategorie(kat); setKategorienDialogOpen(true); }}
                    className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Kategorie bearbeiten"
                  >
                    <IconPencil size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteKategorie(kat)}
                    className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
                    title="Kategorie löschen"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              </div>

              {/* Notes grid */}
              {notes.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {notes
                    .sort((a, b) => {
                      const pa = PRIORITY_CONFIG[a.fields.notiz_prioritaet?.key ?? '']?.order ?? 99;
                      const pb = PRIORITY_CONFIG[b.fields.notiz_prioritaet?.key ?? '']?.order ?? 99;
                      return pa - pb;
                    })
                    .map(note => (
                      <NoteCard
                        key={note.record_id}
                        note={note}
                        borderColorClass={COLOR_BORDER[colorKey] ?? 'border-l-gray-400'}
                        onEdit={() => { setEditNotiz(note); setNotizenDialogOpen(true); }}
                        onDelete={() => setDeleteNotiz(note)}
                      />
                    ))
                  }
                </div>
              ) : (
                <div
                  className="border border-dashed border-border rounded-xl p-4 text-center text-xs text-muted-foreground cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => { setPrefillKategorieId(kat.record_id); setEditNotiz(null); setNotizenDialogOpen(true); }}
                >
                  + Erste Notiz hinzufügen
                </div>
              )}
            </div>
          );
        })}

        {/* Uncategorized */}
        {(() => {
          const notes = grouped.get('__none__') ?? [];
          if (notes.length === 0) return null;
          return (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full shrink-0 bg-gray-300" />
                <h2 className="font-semibold text-sm text-foreground">Ohne Kategorie</h2>
                <Badge variant="secondary" className="text-xs">{notes.length}</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {notes.map(note => (
                  <NoteCard
                    key={note.record_id}
                    note={note}
                    borderColorClass="border-l-gray-300"
                    onEdit={() => { setEditNotiz(note); setNotizenDialogOpen(true); }}
                    onDelete={() => setDeleteNotiz(note)}
                  />
                ))}
              </div>
            </div>
          );
        })()}

        {/* Empty state */}
        {filteredNotizen.length === 0 && notizen.length > 0 && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <IconSearch size={40} stroke={1.5} className="text-muted-foreground" />
            <p className="text-muted-foreground">Keine Notizen gefunden</p>
            <Button variant="outline" size="sm" onClick={() => { setSearch(''); setFilterPriority('alle'); }}>Filter zurücksetzen</Button>
          </div>
        )}
        {notizen.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
            <IconNote size={48} stroke={1.5} className="text-muted-foreground" />
            <div>
              <p className="font-semibold text-foreground">Noch keine Notizen</p>
              <p className="text-sm text-muted-foreground mt-1">Erstelle deine erste Notiz</p>
            </div>
            <Button onClick={() => { setEditNotiz(null); setPrefillKategorieId(null); setNotizenDialogOpen(true); }}>
              <IconPlus size={15} className="mr-1.5" /> Neue Notiz
            </Button>
          </div>
        )}
      </div>

      {/* Dialogs */}
      <NotizenDialog
        open={notizenDialogOpen}
        onClose={() => { setNotizenDialogOpen(false); setEditNotiz(null); setPrefillKategorieId(null); }}
        onSubmit={editNotiz ? handleUpdateNotiz : handleCreateNotiz}
        defaultValues={
          editNotiz
            ? editNotiz.fields
            : prefillKategorieId
              ? { notiz_kategorie: createRecordUrl(APP_IDS.KATEGORIEN, prefillKategorieId) }
              : undefined
        }
        kategorienList={kategorien}
        enablePhotoScan={AI_PHOTO_SCAN['Notizen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Notizen']}
      />

      <KategorienDialog
        open={kategorienDialogOpen}
        onClose={() => { setKategorienDialogOpen(false); setEditKategorie(null); }}
        onSubmit={editKategorie ? handleUpdateKategorie : handleCreateKategorie}
        defaultValues={editKategorie ? editKategorie.fields : undefined}
        enablePhotoScan={AI_PHOTO_SCAN['Kategorien']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Kategorien']}
      />

      <ConfirmDialog
        open={!!deleteNotiz}
        title="Notiz löschen"
        description={`Möchtest du die Notiz "${deleteNotiz?.fields.notiz_titel ?? 'Diese Notiz'}" wirklich löschen?`}
        onConfirm={handleDeleteNotiz}
        onClose={() => setDeleteNotiz(null)}
      />

      <ConfirmDialog
        open={!!deleteKategorie}
        title="Kategorie löschen"
        description={`Möchtest du die Kategorie "${deleteKategorie?.fields.kategorie_name ?? 'Diese Kategorie'}" wirklich löschen?`}
        onConfirm={handleDeleteKategorie}
        onClose={() => setDeleteKategorie(null)}
      />
    </div>
  );
}

// --- NoteCard ---
interface NoteCardProps {
  note: EnrichedNotizen;
  borderColorClass: string;
  onEdit: () => void;
  onDelete: () => void;
}

function NoteCard({ note, borderColorClass, onEdit, onDelete }: NoteCardProps) {
  const priorityKey = note.fields.notiz_prioritaet?.key ?? '';
  const pConfig = PRIORITY_CONFIG[priorityKey];
  const tags = (note.fields.notiz_tags ?? '').split(',').map(t => t.trim()).filter(Boolean);

  return (
    <div className={`bg-card border border-border rounded-xl p-4 border-l-4 ${borderColorClass} flex flex-col gap-2 overflow-hidden hover:shadow-md transition-shadow`}>
      <div className="flex items-start justify-between gap-2 min-w-0">
        <p className="font-semibold text-sm text-foreground leading-snug truncate min-w-0">
          {note.fields.notiz_titel ?? '(Kein Titel)'}
        </p>
        <div className="flex gap-1 shrink-0">
          <button
            onClick={onEdit}
            className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <IconPencil size={14} />
          </button>
          <button
            onClick={onDelete}
            className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
          >
            <IconTrash size={14} />
          </button>
        </div>
      </div>

      {note.fields.notiz_inhalt && (
        <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
          {note.fields.notiz_inhalt}
        </p>
      )}

      <div className="flex items-center flex-wrap gap-1.5 mt-auto pt-1">
        {pConfig && (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${pConfig.className}`}>
            {pConfig.label}
          </span>
        )}
        {note.fields.notiz_datum && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <IconCalendar size={11} className="shrink-0" />
            {formatDate(note.fields.notiz_datum)}
          </span>
        )}
        {tags.slice(0, 2).map(tag => (
          <span key={tag} className="inline-flex items-center px-1.5 py-0.5 bg-secondary rounded-md text-xs text-secondary-foreground truncate max-w-[80px]">
            {tag}
          </span>
        ))}
        {tags.length > 2 && (
          <span className="text-xs text-muted-foreground">+{tags.length - 2}</span>
        )}
      </div>
    </div>
  );
}

// --- Skeleton & Error ---
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}


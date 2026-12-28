import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Download, Eye, FileText, Pencil, Plus, Trash2, UploadCloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { requireSupabase } from '../lib/supabase';
import {
  CERT_MAX_BYTES,
  normalizeCertMime,
  prepareCertFile,
  tryDirectCertificateUpload,
  uploadCertificateAlternative,
} from '../lib/certificateUpload';
import type { Certificate } from '../lib/types';
import { Badge, Button, EmptyState, Field, Modal, SectionTitle, Sheet, SketchDivider, Spinner, TextInput, useToast } from '../components/ui';

interface FormState {
  title: string;
  issuing_organization: string;
  issue_date: string;
  description: string;
}

const emptyForm: FormState = { title: '', issuing_organization: '', issue_date: '', description: '' };

function extForMime(mime: string) {
  if (mime === 'application/pdf') return 'pdf';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

export function CertificatesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Certificate | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{ cert: Certificate; url: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewRevokeRef = useRef<(() => void) | null>(null);

  const closePreview = useCallback(() => {
    previewRevokeRef.current?.();
    previewRevokeRef.current = null;
    setPreview(null);
  }, []);

  useEffect(() => () => previewRevokeRef.current?.(), []);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await requireSupabase()
        .from('certificates').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
      if (error) throw error;
      setCerts((data ?? []) as Certificate[]);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load certificates.', 'error');
    } finally { setLoading(false); }
  }, [user, toast]);

  useEffect(() => { void load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(emptyForm); setFile(null); setFormOpen(true); };
  const openEdit = (c: Certificate) => {
    setEditing(c);
    setForm({ title: c.title, issuing_organization: c.issuing_organization, issue_date: c.issue_date ?? '', description: c.description ?? '' });
    setFile(null);
    setFormOpen(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!editing && !file) { toast('Choose a PDF, JPG, JPEG, PNG or WEBP file.', 'error'); return; }

    let prepared = null;
    if (file) {
      const mime = normalizeCertMime(file);
      if (!mime || file.size > CERT_MAX_BYTES) {
        toast('Only PDF, JPG, JPEG, PNG or WEBP up to 10 MB are allowed. If your phone saved a HEIC photo, select JPEG instead.', 'error');
        return;
      }
      prepared = await prepareCertFile(file, mime);
    }

    setUploading(true);
    try {
      const sb = requireSupabase();
      const payload = {
        title: form.title.trim(),
        issuing_organization: form.issuing_organization.trim(),
        issue_date: form.issue_date || null,
        description: form.description.trim() || null,
        updated_at: new Date().toISOString(),
      };

      let storageMode: 'storage' | 'database' = editing?.storage_mode ?? 'storage';
      let filePath = editing?.file_path;
      let fileName = editing?.file_name ?? '';
      let fileType = editing?.file_type ?? '';
      let fileSize = editing?.file_size ?? 0;

      if (prepared) {
        const candidatePath = `${user.id}/${editing?.id ?? crypto.randomUUID()}-${Date.now()}.${extForMime(prepared.mime)}`;
        const direct = await tryDirectCertificateUpload(sb, candidatePath, prepared);
        if (direct.ok) {
          filePath = candidatePath;
          fileName = prepared.fileName;
          fileType = prepared.mime;
          fileSize = prepared.size;
          storageMode = 'storage';

          const fullPayload = { ...payload, file_path: filePath, file_name: fileName, file_type: fileType, file_size: fileSize, storage_mode: storageMode };
          const { error } = editing
            ? await sb.from('certificates').update(fullPayload).eq('id', editing.id).eq('user_id', user.id)
            : await sb.from('certificates').insert({ ...fullPayload, user_id: user.id });
          if (error) {
            await sb.storage.from('certificates').remove([candidatePath]);
            throw error;
          }
        } else {
          // Alternative transport/storage: base64 JSON to Edge Function, with
          // automatic database fallback if Supabase Storage is unavailable.
          const alt = await uploadCertificateAlternative(sb, {
            prepared,
            title: payload.title,
            issuing_organization: payload.issuing_organization,
            issue_date: payload.issue_date,
            description: payload.description,
            certificateId: editing?.id,
          });
          if (!alt.ok) {
            throw new Error(`Direct upload failed (${direct.error}); backup upload also failed (${alt.error}).`);
          }
          toast(editing ? 'Certificate updated' : 'Certificate saved to your vault', 'success');
          setFormOpen(false); setFile(null); setEditing(null);
          await load();
          return;
        }
      } else {
        const { error } = await sb.from('certificates').update(payload).eq('id', editing!.id).eq('user_id', user.id);
        if (error) throw error;
      }

      toast(editing ? 'Certificate updated' : 'Certificate saved to your vault', 'success');
      setFormOpen(false); setFile(null); setEditing(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save certificate.', 'error');
    } finally { setUploading(false); }
  };

  const getFileUrl = async (cert: Certificate, download = false): Promise<{ url: string; revoke?: () => void }> => {
    const sb = requireSupabase();
    if (cert.storage_mode === 'database') {
      const { data: { session } } = await sb.auth.getSession();
      const { data, error } = await sb.functions.invoke('certificate-file', {
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: { file_path: cert.file_path, file_name: cert.file_name, download },
      });
      if (error || !data) throw error ?? new Error('Could not open file.');
      const url = URL.createObjectURL(data as Blob);
      return { url, revoke: () => URL.revokeObjectURL(url) };
    }
    const { data, error } = await sb.storage.from('certificates').createSignedUrl(cert.file_path, 120, download ? { download: cert.file_name } : undefined);
    if (error || !data) throw error ?? new Error('Could not open file.');
    return { url: data.signedUrl };
  };

  const openPreview = async (cert: Certificate) => {
    setPreviewLoading(true);
    try {
      const { url, revoke } = await getFileUrl(cert);
      previewRevokeRef.current?.();
      previewRevokeRef.current = revoke ?? null;
      setPreview({ cert, url });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not preview certificate.', 'error');
    } finally { setPreviewLoading(false); }
  };

  const download = async (cert: Certificate) => {
    try {
      const { url, revoke } = await getFileUrl(cert, true);
      const a = document.createElement('a');
      a.href = url; a.download = cert.file_name; a.target = '_blank'; a.rel = 'noopener noreferrer';
      document.body.appendChild(a); a.click(); a.remove();
      if (revoke) setTimeout(revoke, 60_000);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not download certificate.', 'error');
    }
  };

  const remove = async (cert: Certificate) => {
    if (!window.confirm(`Delete "${cert.title}" from your vault?`)) return;
    const sb = requireSupabase();
    const { error } = await sb.from('certificates').delete().eq('id', cert.id).eq('user_id', user?.id ?? '');
    if (error) { toast(error.message, 'error'); return; }
    if (cert.storage_mode === 'database') {
      await sb.from('certificate_files').delete().eq('file_path', cert.file_path).eq('user_id', user?.id ?? '');
    } else {
      await sb.storage.from('certificates').remove([cert.file_path]);
    }
    toast('Certificate deleted', 'success');
    await load();
  };

  if (loading) return <Spinner label="Opening your certificate vault..." />;

  return (
    <div className="space-y-6 animate-floatIn">
      <SectionTitle
        title="My Certificates"
        subtitle="A private vault for your achievements. Only you can view, preview or download your files."
        action={<Button onClick={openNew}><Plus className="w-4 h-4" /> Upload Certificate</Button>}
      />

      <div className="flex items-center gap-3">
        <Badge color="blue">Total uploaded: {certs.length}</Badge>
        <span className="text-xs text-ink-faint">PDF, JPG, JPEG, PNG · up to 10 MB</span>
      </div>

      {certs.length === 0 ? (
        <EmptyState icon={<UploadCloud className="w-9 h-9" />} title="Your vault is ready" text="Upload certificates from your phone or computer and keep them neatly organized." action={<Button onClick={openNew}><Plus className="w-4 h-4" /> Upload first certificate</Button>} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {certs.map((c) => (
            <Sheet key={c.id} pad={false} className="p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-pencil-purple/12 border border-pencil-purple/30 text-pencil-purple flex items-center justify-center shrink-0"><FileText className="w-5 h-5" /></div>
                <Badge color={c.file_type === 'application/pdf' ? 'red' : 'purple'}>{c.file_type === 'application/pdf' ? 'PDF' : 'Image'}</Badge>
              </div>
              <div>
                <h3 className="font-hand text-2xl leading-tight">{c.title}</h3>
                <p className="text-xs font-semibold text-ink-soft dark:text-night-ink/70 mt-1">{c.issuing_organization}</p>
                {c.issue_date && <p className="text-[11px] text-ink-faint mt-0.5">Issued {new Date(`${c.issue_date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>}
                {c.description && <p className="text-xs text-ink-faint mt-2 line-clamp-2">{c.description}</p>}
              </div>
              <SketchDivider className="my-0" />
              <div className="flex flex-wrap items-center gap-1">
                <Button variant="outline" className="text-xs px-2.5 py-1.5" onClick={() => void openPreview(c)} disabled={previewLoading}><Eye className="w-3.5 h-3.5" /> Preview</Button>
                <Button variant="ghost" className="text-xs px-2.5 py-1.5" onClick={() => void download(c)}><Download className="w-3.5 h-3.5" /> Download</Button>
                <Button variant="ghost" className="text-xs px-2.5 py-1.5" onClick={() => openEdit(c)}><Pencil className="w-3.5 h-3.5" /> Edit</Button>
                <Button variant="ghost" className="text-xs px-2.5 py-1.5 text-pencil-red" onClick={() => void remove(c)}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            </Sheet>
          ))}
        </div>
      )}

      {/* Upload / edit modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit certificate details' : 'Upload a certificate'}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Certificate title"><TextInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Python for Everybody" required /></Field>
          <Field label="Issuing organization"><TextInput value={form.issuing_organization} onChange={(e) => setForm({ ...form, issuing_organization: e.target.value })} placeholder="e.g. Coursera / University" required /></Field>
          <Field label="Issue date (optional)"><TextInput type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} /></Field>
          <Field label="Description (optional)"><TextInput value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Course, credential ID, notes…" /></Field>
          <Field label={editing ? 'Replace file (optional)' : 'Certificate file'} hint="PDF, JPG, JPEG or PNG · max 10 MB · photos are auto-optimized">
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs file:mr-3 file:rounded-lg file:border file:border-ink/20 file:bg-transparent file:px-3 file:py-2 file:text-xs file:font-semibold hover:file:border-pencil-blue"
              required={!editing}
            />
          </Field>
          {uploading && <p className="text-xs text-ink-faint">Optimizing and saving your certificate…</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={uploading}>{uploading ? 'Saving…' : editing ? 'Save changes' : 'Upload'}</Button>
          </div>
        </form>
      </Modal>

      {/* Preview modal */}
      <Modal open={Boolean(preview)} onClose={closePreview} title={preview?.cert.title ?? 'Preview'} wide>
        {preview && (
          <div className="space-y-3">
            <p className="text-xs text-ink-faint">{preview.cert.issuing_organization} · {preview.cert.file_name}</p>
            {preview.cert.file_type === 'application/pdf' ? (
              <iframe src={preview.url} title={preview.cert.title} className="w-full h-[65vh] rounded-xl border border-ink/15" />
            ) : (
              <img src={preview.url} alt={preview.cert.title} className="w-full max-h-[65vh] object-contain rounded-xl border border-ink/15" />
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => void download(preview.cert)}><Download className="w-4 h-4" /> Download</Button>
              <Button onClick={closePreview}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

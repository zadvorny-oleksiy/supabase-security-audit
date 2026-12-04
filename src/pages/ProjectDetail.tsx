import type { FileObject } from '@supabase/storage-js'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useParams } from 'react-router'
import { Markdown } from '../components/Markdown'
import { Button, Card, Textarea } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import type { Project } from '../lib/types'

const BUCKET = 'project-files'

export default function ProjectDetail() {
  const { id } = useParams()
  const { session } = useAuth()
  const userId = session!.user.id
  const [project, setProject] = useState<Project | null>(null)
  const [notes, setNotes] = useState('')
  const [editing, setEditing] = useState(false)
  const [files, setFiles] = useState<FileObject[]>([])
  const folder = `${userId}/${id}`

  async function loadFiles() {
    const { data } = await supabase.storage.from(BUCKET).list(folder)
    setFiles(data ?? [])
  }

  useEffect(() => {
    supabase
      .from('projects')
      .select('*')
      .eq('id', id!)
      .single()
      .then(({ data }) => {
        setProject(data)
        setNotes(data?.notes ?? '')
      })
    void loadFiles()
  }, [id])

  async function saveNotes() {
    await supabase.from('projects').update({ notes }).eq('id', id!)
    setProject((p) => (p ? { ...p, notes } : p))
    setEditing(false)
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    await supabase.storage.from(BUCKET).upload(`${folder}/${file.name}`, file, { upsert: true })
    void loadFiles()
  }

  // The bucket is private: files open through a short-lived signed URL.
  async function openFile(name: string) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(`${folder}/${name}`, 60)
    if (data) window.open(data.signedUrl, '_blank', 'noopener')
  }

  if (!project) return <p className="text-slate-500">Loading…</p>

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{project.title}</h1>
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Notes</h2>
          {editing ? (
            <Button onClick={saveNotes}>Save</Button>
          ) : (
            <button className="text-sm text-indigo-600" onClick={() => setEditing(true)}>
              Edit
            </button>
          )}
        </div>
        {editing ? (
          <Textarea
            rows={8}
            maxLength={20000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        ) : (
          <Markdown text={project.notes || '_No notes yet._'} />
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-medium">Files</h2>
        <ul className="mb-4 space-y-1 text-sm">
          {files.map((f) => (
            <li key={f.name}>
              <button className="text-indigo-600 underline" onClick={() => openFile(f.name)}>
                {f.name}
              </button>
            </li>
          ))}
          {files.length === 0 && <li className="text-slate-500">No files yet.</li>}
        </ul>
        <input type="file" onChange={upload} className="text-sm" aria-label="Upload a file" />
      </Card>
    </div>
  )
}

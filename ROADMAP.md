# Chrono Roadmap

Stato al 30 dicembre 2026. Le voci sono ordinate per priorità dentro ogni fase.

## Fase 0. Completato e consolidamento immediato

| Voce | Stato | Note |
| --- | --- | --- |
| Profilo utente `/u/[username]` nella shell Rework | Fatto | Nuova vista `DemoProfileView`, breadcrumb `Profilo`, footer sidebar cliccabile |
| Permessi profilo lato server | Fatto | `GET /api/profiles/[username]` limita i dati completi ai titolari e agli Admin/Owner del workspace attivo |
| Stato presenza (Online, Via, Non disturbare, Offline) e nota di stato | Completato in app | Migrazione `20261227010000_profile_presence.sql` da verificare su Supabase |
| Fix conteggio "Progetti associati" | Fatto | Usa lead e membri effettivi del progetto, senza utenti derivati |
| Autocompilazione Persona Fisica da azienda associata | Fatto | Campi restano modificabili, azione "Riapplica dati azienda" |
| Full-page Workflow Builder, tab stile Plane, tree sidebar e uploader tratteggiato | Fatto | Blocchi con icone/slug, variabili `{{ }}` cliccabili per step, animazioni tabs, cache async per workspace |
| Storage privato S3 / Cloudflare R2 (`chrono-assets`) | Fatto | Client `aws4fetch` in `src/lib/s3Storage.ts` con presigned `PUT`/`GET`, `HEAD`, cleanup `DELETE` e fallback Supabase privato |
| Tab `Files` nei Progetti e centro globale `/files` | Fatto | Vista per progetto (`ProjectFilesSection`) e hub workspace (`/files`) raggruppato per progetto, filtri, salvataggio diretto da `PdfCompiler`, DDT e allegati Issue |
| Tabella `project_assets`, ACL e migrazione asset legacy | Fatto | Migrazione `20261230010000_project_assets_and_storage.sql` applicata, permessi `restricted` (Owner/Admin/Lead), `scripts/migrate-assets-to-r2.ts` e `scripts/test-r2-assets.ts` |
| Eliminazione file sicura (conferma + purge reale dal bucket) | Fatto | Modale nativa `ConfirmDeleteAssetDialog`, rimozione fisica su R2/Supabase (`?permanent=1`), pulizia riferimenti su Issue/Costi e promozione automatica versioni |
| Redesign mobile Dettaglio Progetto e dropdown sicuri | Fatto | Header mobile in colonna, Proprietà sopra le tab con `Nascondi proprietà`, sfumatura laterale sulle tab scorrevoli, dropdown vincolati al viewport e sezioni secondarie chiuse di default |

## Fase 1. Stabilità, Storage R2 e dati reali

- Configurare la **CORS Policy** sul bucket Cloudflare R2 `chrono-assets` per `http://localhost:3000` e il dominio Vercel (`GET`, `PUT`, `HEAD`), impostare le variabili `R2_*` su Vercel e completare il test end-to-end dal browser (upload, viewer PDF, issue attachment, delete dal bucket).
- Verificare e completare su Supabase eventuali migrazioni `20261227*` ancora pendenti (`20261227000000_clients_crm.sql`, `20261227010000_profile_presence.sql`, `20261227020000_project_members.sql`, `20261227030000_project_clients.sql`).
- **Storico multi-versione UI nei File**: drawer/selettore per consultare, scaricare o ripristinare tutte le versioni precedenti (`v1..vn`) collegate tramite `version_group_id` (oggi la catena e gestita dal backend ma la UI mostra solo l'ultima versione).
- **Azioni bulk e cestino recuperabile in `/files`**: selezione multipla, download archivio ZIP di progetto ed eventuale cestino a scadenza (es. 30 giorni) separato dalla rimozione definitiva immediata.
- **Bucket CDN R2 pubblico dedicato** (`R2_PUBLIC_BUCKET` e `R2_PUBLIC_DOMAIN`, es. `img.cristianobleve.com`) per servire copertine progetti, icone, avatar e loghi workspace riducendo la banda su Supabase `chrono-media`.
- **Telemetria quota e limiti storage R2**: riepilogo GB usati per workspace e per progetto, soglie configurabili e avvisi prima del superamento limiti.
- Configurare `C:\Users\bleve\.gemini\config\chrono.json` con la Chrono API key per abilitare sync automatico milestone, issue e media tramite `chrono-connector` (`127.0.0.1:4789`).
- Presenza automatica: heartbeat ogni 60 secondi, passaggio a "Via" dopo 10 minuti di inattività e a "Offline" alla chiusura della sessione (Supabase Realtime Presence).
- Membri di progetto reali: tabella `project_members` con ruoli `lead`, `member` e `viewer`. Integrazione applicativa pronta, verifica migrazione remota.
- Selettori Cliente: ulteriore rifinitura troncamento e leggibilità su form lunghi oltre `CompactDropdown` già vincolato al viewport.
- Allineamento delle pagine utility alla shell Rework (Calendario, Cestino, Pomodoro, Timeline, Eisenhower, Habits, Liste, Tag e Viste), con le task già nella vista Issue Rework.
- Toast globali compatti, centrati in basso e con tono visivo per severità.
- Rimuovere le viste legacy non più raggiungibili (`ProfileDetailView`, vecchie pagine `settings/*` duplicate) dopo verifica.
- Test end-to-end automatici (Playwright) per: cambio workspace, creazione progetto, Clienti, Nodes, DDT, File upload/delete R2.

## Fase 2. Clienti e amministrazione

- Associazione di più clienti/enti al progetto e pagina dettaglio cliente con dati e progetti associati. Codice pronto, migrazione `20261227030000_project_clients.sql` da applicare su Supabase.
- Scheda cliente con storico: progetti, costi, DDT, fatture emesse, note datate.
- Import e sync bidirezionale clienti con Fatture in Cloud (oggi solo import).
- Deduplica automatica per P.IVA e dominio, con unione guidata di due schede.
- Esportazione rubrica in CSV e vCard.
- Ruoli granulari sui clienti: chi può vedere dati fiscali e costi.

## Fase 3. Team e permessi

- Pagina "Membri" con elenco, presenza in tempo reale, filtri per dipartimento e ruolo.
- Ruoli personalizzati oltre Owner, Admin, Associato, Ospite (permessi per area: Costi, Clienti, Nodes, Impostazioni).
- Log di audit consultabile da Admin: chi ha modificato cosa e quando.
- Inviti con scadenza e ruolo predefinito per progetto.

## Fase 4. Nodes e automazioni

- Editor visuale a grafo per sequenze con rami condizionali.
- Azioni e trigger completi per gli Asset (`project_asset.uploaded`, `project_asset.signed`, `project_asset.deleted`) per notificare clienti, archiviare fatture o lanciare webhook su documenti firmati.
- Retry configurabile per step, con backoff e notifica su errore definitivo.
- Variabili e segreti condivisi a livello workspace riutilizzabili tra Nodes.
- Documentazione completa per ogni connettore (trigger, azioni, parametri, esempi payload).
- Marketplace interno di Custom Tool esportabili e importabili in JSON.

## Fase 5. UI Kit Chrono

- Pacchetto `@chrono/ui` con primitive già esistenti (`CompactDropdown`, `RwNativeDialog`, `CompletionRing`, `RunProgressIndicator`, `UserPresenceDot`, `ClientSelectDropdown`).
- Token di design documentati (colori, raggi squircle, tipografia Inter e Stack Sans, motion).
- Pagina catalogo componenti interna con stati e varianti.
- Regole lint che bloccano barre orizzontali nei modali, badge decorativi e colori fuori palette.

## Fase 6. Prodotto e distribuzione

- App desktop con sync offline completo tramite connettore Rust.
- Notifiche push e digest email giornaliero tramite SMTP custom già configurabile.
- Ricerca globale full text su issue, progetti, clienti e commenti.
- Report periodici per progetto (avanzamento, costi, scostamenti) esportabili in PDF.

## Decisioni aperte

- Presenza: solo manuale oppure anche automatica da attività? Proposta: entrambe, con la scelta manuale che prevale.
- UI Kit: pacchetto separato nel monorepo oppure cartella interna `src/components/ui-kit`?

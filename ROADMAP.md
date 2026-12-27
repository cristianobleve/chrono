# Chrono Roadmap

Stato al 27 dicembre 2026. Le voci sono ordinate per priorità dentro ogni fase.

## Fase 0. Da chiudere subito (in corso)

| Voce | Stato | Note |
| --- | --- | --- |
| Profilo utente `/u/[username]` nella shell Rework | Fatto | Nuova vista `DemoProfileView`, breadcrumb `Profilo`, footer sidebar cliccabile |
| Permessi profilo lato server | Fatto | `GET /api/profiles/[username]` limita i dati completi ai titolari e agli Admin/Owner del workspace attivo |
| Stato presenza (Online, Via, Non disturbare, Offline) e nota di stato | Completato in app | Migrazione `20261227010000_profile_presence.sql` da applicare su Supabase |
| Fix conteggio "Progetti associati" | Fatto | Usa lead e membri effettivi del progetto, senza utenti derivati |
| Autocompilazione Persona Fisica da azienda associata | Fatto | Campi restano modificabili, azione "Riapplica dati azienda" |
| Full-page Workflow Builder, tab stile Plane, tree sidebar e uploader tratteggiato | Fatto | Blocchi con icone/slug, variabili `{{ }}` cliccabili per step, animazioni tabs, cache async per workspace |

## Fase 1. Stabilità e dati reali

- Applicare su Supabase le migrazioni pendenti: `20261227000000_clients_crm.sql`, `20261227010000_profile_presence.sql`, `20261227020000_project_members.sql` e `20261227030000_project_clients.sql` (richiede un account con privilegi sul progetto).
- Presenza automatica: heartbeat ogni 60 secondi, passaggio a "Via" dopo 10 minuti di inattività e a "Offline" alla chiusura della sessione (Supabase Realtime Presence).
- Membri di progetto reali: tabella `project_members` con ruoli `lead`, `member` e `viewer`. Integrazione applicativa pronta, migrazione remota ancora da applicare.
- Selettori Cliente: evitare il troncamento nei trigger compatti (Proprietà progetto e form inline Costi).
- Allineamento delle pagine utility alla shell Rework (Calendario, Cestino, Pomodoro, Timeline, Eisenhower, Habits, Liste, Tag e Viste), con le task già nella vista Issue Rework.
- Toast globali compatti, centrati in basso e con tono visivo per severità.
- Rimuovere le viste legacy non più raggiungibili (`ProfileDetailView`, vecchie pagine `settings/*` duplicate) dopo verifica.
- Test end-to-end automatici (Playwright) per: cambio workspace, creazione progetto, Clienti, Nodes, DDT.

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

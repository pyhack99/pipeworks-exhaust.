# PIPEWORKS – hjemmeside

## Sider
- `index.html` – forside, information om PIPEWORKS og kontakt.
- `marketplace.html` – marked med tekstfelter til udstødningsmærke og scootermodel, dropdowns til motortype og udstødningens stand samt prisinterval-slider.
- `product.html` – detaljer om en annonce.
- `portfolio.html` – galleri med tidligere arbejde.\n- `frisk-op.html` – service til rengøring og opfriskning af udstødninger.\n- `portfolio.html` – galleri med renoveringer og projekter.
- `request.html` – kort formular til at efterlyse en udstødning med navn, kontaktoplysning og udstødningsmærke/model.
- `sell.html` – formular til at tilbyde en brugt udstødning til PIPEWORKS.
- `admin.html` – loginbeskyttet administrationspanel med menupunkter øverst.
- `style.css` og `script.js` – fælles design og funktionalitet.
- `supabase-setup.sql` – opretter databasen, sikkerhedsregler og billedlagring.

## Sådan starter du hjemmesiden lokalt
1. Pak ZIP-filen ud.
2. Åbn mappen i VS Code.
3. Start siden med Live Server (højreklik på `index.html` → Open with Live Server). Brug ikke `file://`.

## Supabase – skal SQL-filen køres?
Ja. SQL-filen skal køres én gang i Supabase, ikke i PowerShell eller VS Code. PipeWorks-projektet er allerede oprettet og opdateret. Den nye sælg-formular kræver kolonnerne `contact` og `requested_work`; den aktuelle Supabase-database har fået kolonnerne `contact`, `requested_work` og `contact_consent` direkte. Hvis du opsætter et helt nyt projekt, kører du hele `supabase-setup.sql` én gang.

For et helt nyt Supabase-projekt:
1. Opret et projekt på Supabase.
2. Åbn projektets **SQL Editor**.
3. Åbn `supabase-setup.sql` i VS Code, kopiér hele indholdet, indsæt det i SQL Editor og tryk **Run**.
4. Gå til **Authentication → Users** og opret din egen bruger med e-mail og adgangskode.
5. Kopiér brugerens UUID. Åbn SQL Editor og kør (indsæt din egen UUID):
   `insert into public.admin_users (user_id) values ('DIN-BRUGER-UUID');`
6. `config.js` er allerede udfyldt til PIPEWORKS med projektets Project URL og publishable key. Publishable key er beregnet til browserbrug. Brug aldrig service_role- eller secret key i frontend.

Når SQL-scriptet er kørt, er tabeller, adgangsregler (RLS) og Storage-buckets oprettet. SQL-scriptet starter ikke hjemmesiden; det opretter databasen.

## Vigtigt om `.env`, GitHub og Supabase-nøgler
- `.env` er til lokale noter/konfiguration og er ignoreret af Git via `.gitignore`.
- En almindelig statisk HTML-side kan **ikke** læse `.env` direkte. Derfor læser hjemmesiden `config.js`.
- `config.js` indeholder kun Supabase publishable key, som er beregnet til at være synlig i browseren. Den er derfor med i projektpakken, så statisk hosting virker direkte.
- Supabase **anon/publishable key** er beregnet til browserbrug. Den kan ses af besøgende; sikkerheden skal derfor komme fra RLS-politikkerne.
- Brug ALDRIG `service_role`- eller secret key i `config.js`, `.env` til frontend, HTML eller JavaScript. Den nøgle må aldrig sendes til browseren eller GitHub.
- GitHub Pages-workflowet ligger i `.github/workflows/pages.yml`. For at bruge det: gå til GitHub → Settings → Secrets and variables → Actions → New repository secret, og opret `SUPABASE_URL` og `SUPABASE_PUBLISHABLE_KEY`. Workflowet opretter `config.js` under udgivelsen, så filen og dine lokale værdier ikke skal pushes til GitHub. Den publishable/anon-nøgle er beregnet til browserbrug og er ikke en hemmelig nøgle.

## Marked og lokation
PIPEWORKS har base i Kokkedal, Danmark. Markedet har ingen lokationssøgning. Udstødningsmærke og scootermodel søges i tekstfelter, motortype og udstødningens stand vælges i dropdowns, og prisintervallet styres med en dobbelt-slider. Stand kan bl.a. være god, brugt/slidt, rengjort, renoveret, repareret eller defekt.

## Installer PIPEWORKS som webapp
Siden indeholder webapp-manifest, ikoner og service worker. Udgiv den via GitHub Pages eller anden HTTPS-hosting, åbn siden i en understøttet browser, og vælg browserens **Installer app** eller **Føj til startskærm**. Den grundlæggende side-shell kan åbnes igen offline efter første besøg; Supabase-login, formularindsendelser, billeder og live annoncer kræver stadig internetforbindelse.

## Sælgerformularens kontaktaccept
Sælgerformularen kræver, at afsenderen markerer, at PIPEWORKS må kontakte vedkommende om tilbuddet. Accepten gemmes i `seller_offers.contact_consent`. Den aktuelle Supabase-database er opdateret med denne kolonne.

## Bemærkninger
- Der vises ingen opdigtede annonceeksempler; markedet er tomt, indtil du opretter rigtige produkter.
- Købsknapper fører til DBA-linket, der gemmes på annoncen. Der er ikke indbygget betaling.
- Gennemgå privatlivstekst og formularernes databehandling, før du tager imod rigtige kundeoplysninger.


## Flere produktbilleder (V9)

Når du opretter et produkt i admin, kan du vælge op til 12 billeder på én gang. Hvert billede må højst fylde 5 MB. Produktets første billede bruges som miniature i markedet; alle billeder vises på produktsiden. Databasen bruger kolonnen `products.image_urls` (JSONB). V9-opsætningen tilføjer kolonnen automatisk via SQL-linjen i `supabase-setup.sql`; hvis du allerede har en eksisterende database, er ændringen allerede kørt på PIPEWORKS-projektet.

DBA-knappen på produktsiden hedder nu **Se annoncen på DBA**.

import { db, requireUser } from "./supabase.js";

let supabase;

async function init() {
  await requireUser();
  supabase = await db();

  // your existing initialization code here


// =====================================================
// DOM ELEMENTS
// =====================================================

const fileInput =
    document.getElementById("fileInput");
const datasetTypeInput = document.getElementById("datasetType");

const selectFileBtn =
    document.getElementById("selectFileBtn");

const selectedFile =
    document.getElementById("selectedFile");

const uploadArea =
    document.getElementById("uploadArea");

const validationCard =
    document.getElementById("validationCard");

const validationResult =
    document.getElementById("validationResult");

const previewCard =
    document.getElementById("previewCard");

const importStats =
    document.getElementById("importStats");

const previewTableBody =
    document.getElementById("previewTableBody");

const previewCount =
    document.getElementById("previewCount");

const cancelImportBtn =
    document.getElementById("cancelImportBtn");

const importDataBtn =
    document.getElementById("importDataBtn");

const progressCard =
    document.getElementById("progressCard");

const progressBar =
    document.getElementById("progressBar");

const progressText =
    document.getElementById("progressText");

const resultCard =
    document.getElementById("resultCard");

const resultContent =
    document.getElementById("resultContent");


// =====================================================
// REQUIRED CSV COLUMNS
// =====================================================

const REQUIRED_COLUMNS = [

    "id",

    "current_age",

    "birth_year",

    "birth_month",

    "gender",

    "address",

    "per_capita_income",

    "yearly_income",

    "total_debt",

    "credit_score",

    "num_credit_cards",

    "transaction_id",

    "date",

    "client_id",

    "card_id",

    "amount",

    "use_chip",

    "merchant_id",

    "merchant_city",

    "merchant_state",

    "zip"

];

const DATASETS = {
    financial: { label: "financial dataset", required: REQUIRED_COLUMNS },
    leads: { label: "lead dataset", required: ["ID", "Lead_Creation_Date", "City_Code", "Monthly_Income", "Contacted", "Source", "Loan_Amount", "Approved"] },
    investments: { label: "investment-preference dataset", required: ["gender", "age", "Avenue", "Factor", "Objective", "Purpose", "Duration", "Source"] }
};


// =====================================================
// STATE
// =====================================================

let importedRows = [];

let selectedFileObject = null;
let cancelRequested = false;
let activeImportJobId = null;

datasetTypeInput.addEventListener("change", async () => {
    if (selectedFileObject) await processFile(selectedFileObject);
});




// =====================================================
// SELECT FILE
// =====================================================

selectFileBtn.addEventListener(
    "click",
    () => {

        fileInput.click();

    }
);


// =====================================================
// FILE SELECTED
// =====================================================

fileInput.addEventListener(
    "change",
    async (event) => {

        const file =
            event.target.files[0];

        if (!file) return;

        selectedFileObject = file;

        selectedFile.textContent =
            file.name;

        await processFile(file);

    }
);


// =====================================================
// DRAG & DROP
// =====================================================

uploadArea.addEventListener(
    "dragover",
    (event) => {

        event.preventDefault();

        uploadArea.classList.add(
            "dragging"
        );

    }
);


uploadArea.addEventListener(
    "dragleave",
    () => {

        uploadArea.classList.remove(
            "dragging"
        );

    }
);


uploadArea.addEventListener(
    "drop",
    async (event) => {

        event.preventDefault();

        uploadArea.classList.remove(
            "dragging"
        );

        const file =
            event.dataTransfer.files[0];

        if (!file) return;

        selectedFileObject = file;

        selectedFile.textContent =
            file.name;

        await processFile(file);

    }
);


// =====================================================
// PROCESS FILE
// =====================================================

async function processFile(file) {

    resetInterface();

    validationCard.style.display =
        "block";

    validationResult.innerHTML = `
        <div class="loading">
            Reading file...
        </div>
    `;

    try {

        const arrayBuffer =
            await file.arrayBuffer();

        const workbook =
            XLSX.read(
                arrayBuffer,
                {
                    type: "array",
                    cellDates: true
                }
            );

        if (
            !workbook.SheetNames ||
            workbook.SheetNames.length === 0
        ) {

            throw new Error(
                "No worksheet found."
            );

        }

        const sheetName =
            workbook.SheetNames[0];

        const worksheet =
            workbook.Sheets[sheetName];

        const rows =
            XLSX.utils.sheet_to_json(
                worksheet,
                {
                    defval: null,
                    raw: false
                }
            );

        if (!rows.length) {

            throw new Error(
                "The uploaded file contains no records."
            );

        }

        importedRows = rows;

        validateColumns(rows);

    } catch (error) {

        console.error(error);

        validationResult.innerHTML = `
            <div class="error-message">

                <strong>Unable to read file</strong>

                <p>
                    ${escapeHTML(error.message)}
                </p>

            </div>
        `;

    }

}


// =====================================================
// VALIDATE COLUMNS
// =====================================================

function validateColumns(rows) {

    const columns =
        Object.keys(rows[0]);

    const dataset = DATASETS[datasetTypeInput.value];
    const missingColumns =
        dataset.required.filter(
            column =>
                !columns.includes(column)
        );

    if (missingColumns.length > 0) {

        validationResult.innerHTML = `

            <div class="error-message">

                <strong>
                    Invalid file structure
                </strong>

                <p>
                    The following columns are missing:
                </p>

                <ul>

                    ${missingColumns
                        .map(
                            column =>
                                `<li>${column}</li>`
                        )
                        .join("")}

                </ul>

            </div>

        `;

        return;

    }


    validationResult.innerHTML = `

        <div class="success-message">

                ✓ ${escapeHTML(dataset.label)} structure is valid.

            <br>

            <small>
                ${columns.length}
                columns detected.
            </small>

        </div>

    `;

    generatePreview(rows);

}


// =====================================================
// GENERATE PREVIEW
// =====================================================

function generatePreview(rows) {

    if (datasetTypeInput.value === "leads") {
        generateLeadPreview(rows);
        return;
    }
    if (datasetTypeInput.value === "investments") {
        generateInvestmentPreview(rows);
        return;
    }

    const clients =
        new Set();

    const cards =
        new Set();

    const transactions =
        new Set();

    const invalid =
        [];

    const duplicateTransactions =
        new Set();

    const transactionSeen =
        new Set();


    rows.forEach(row => {

        if (row.client_id) {

            clients.add(
                String(row.client_id)
            );

        }

        if (row.card_id) {

            cards.add(
                String(row.card_id)
            );

        }

        if (row.transaction_id) {

            const transactionId =
                String(row.transaction_id);

            transactions.add(
                transactionId
            );

            if (
                transactionSeen.has(
                    transactionId
                )
            ) {

                duplicateTransactions.add(
                    transactionId
                );

            }

            transactionSeen.add(
                transactionId
            );

        }


        const requiredId = datasetTypeInput.value === "financial" ? row.client_id && row.transaction_id : datasetTypeInput.value === "leads" ? row.ID : row.Avenue;
        if (!requiredId) {

            invalid.push(row);

        }

    });

    const dates = rows.map(row => normalizeDate(row.date)).filter(Boolean).sort();
    const totalAmount = rows.reduce((sum, row) => sum + (toNumber(row.amount) || 0), 0);


    importStats.innerHTML = `

        <div class="stat-card">

            <strong>
                ${rows.length.toLocaleString()}
            </strong>

            <span>
                Total Records
            </span>

        </div>

        <div class="stat-card"><strong>${dates[0] || "—"}</strong><span>First transaction</span></div>
        <div class="stat-card"><strong>₹${formatNumber(totalAmount)}</strong><span>Total transaction value</span></div>


        <div class="stat-card">

            <strong>
                ${clients.size.toLocaleString()}
            </strong>

            <span>
                Unique Clients
            </span>

        </div>


        <div class="stat-card">

            <strong>
                ${cards.size.toLocaleString()}
            </strong>

            <span>
                Unique Cards
            </span>

        </div>


        <div class="stat-card">

            <strong>
                ${transactions.size.toLocaleString()}
            </strong>

            <span>
                Transactions
            </span>

        </div>


        <div class="stat-card">

            <strong>
                ${invalid.length.toLocaleString()}
            </strong>

            <span>
                Invalid Records
            </span>

        </div>


        <div class="stat-card">

            <strong>
                ${duplicateTransactions.size.toLocaleString()}
            </strong>

            <span>
                Duplicate Transactions
            </span>

        </div>

    `;


    previewTableBody.innerHTML = "";


    const previewRows =
        rows.slice(0, 20);


    previewRows.forEach(row => {

        const tr =
            document.createElement("tr");


        tr.innerHTML = `

            <td>
                ${escapeHTML(
                    row.client_id
                )}
            </td>

            <td>
                ${escapeHTML(
                    row.current_age
                )}
            </td>

            <td>
                ${escapeHTML(
                    row.gender
                )}
            </td>

            <td>
                ₹${formatNumber(
                    row.yearly_income
                )}
            </td>

            <td>
                ₹${formatNumber(
                    row.total_debt
                )}
            </td>

            <td>
                ${escapeHTML(
                    row.credit_score
                )}
            </td>

            <td>
                ${escapeHTML(
                    row.card_id
                )}
            </td>

            <td>
                ${escapeHTML(
                    row.transaction_id
                )}
            </td>

            <td>
                ₹${formatNumber(
                    row.amount
                )}
            </td>

            <td>
                ${escapeHTML(
                    row.merchant_city
                )}
            </td>

        `;


        previewTableBody.appendChild(tr);

    });


    previewCount.textContent =
        `Showing ${previewRows.length} of ${
            rows.length.toLocaleString()
        } records.`;


    previewCard.style.display =
        "block";

}


// =====================================================
// IMPORT
// =====================================================

importDataBtn.addEventListener(
    "click",
    async () => {

        if (!importedRows.length) {

            alert(
                "There is no data to import."
            );

            return;

        }


        importDataBtn.disabled = true;

        cancelRequested = false;

        cancelImportBtn.disabled = true;

        progressCard.style.display =
            "block";

        try {

            const result =
                await importAllData(
                    importedRows
                );

            showImportSuccess(
                result
            );

        } catch (error) {

            console.error(error);

            if (activeImportJobId) {
                await supabase.from("import_jobs").update({
                    status: cancelRequested ? "Cancelled" : "Failed",
                    error_summary: String(error.message || "Import failed").slice(0, 500),
                    completed_at: new Date().toISOString()
                }).eq("id", activeImportJobId);
            }

            showImportError(
                error
            );

        } finally {

            importDataBtn.disabled =
                false;

            cancelImportBtn.disabled =
                false;

        }

    }
);


// =====================================================
// MAIN IMPORT FUNCTION
// =====================================================

async function importAllData(rows) {

    updateProgress(
        5,
        "Preparing data..."
    );


    // -------------------------------------------------
    // GET CURRENT USER
    // -------------------------------------------------

    const {
        data: {
            user
        }
    } =
        await supabase.auth.getUser();


    if (!user) {

        throw new Error(
            "You must be logged in to import data."
        );

    }

    const { data: profile, error: profileError } = await supabase.from("profiles").select("id, role").eq("id", user.id).single();
    if (profileError || !profile || profile.role !== "ADMIN") {
        throw new Error("Only an administrator can import demo data. Ask an administrator to verify your profile and role.");
    }
    const { data: importJob, error: jobError } = await supabase.from("import_jobs").insert({
        filename: selectedFileObject?.name || "Demo CSV", source_type: "demo", status: "Running", total_rows: rows.length, created_by: user.id
    }).select("id").single();
    if (jobError) throw jobError;
    activeImportJobId = importJob.id;

    if (datasetTypeInput.value === "leads") {
        const result = await importLeadDataset(rows);
        await finishImportJob(importJob.id, user.id, rows.length, "lead_data");
        return result;
    }
    if (datasetTypeInput.value === "investments") {
        const result = await importInvestmentDataset(rows);
        await finishImportJob(importJob.id, user.id, rows.length, "investment_data");
        return result;
    }


    // -------------------------------------------------
    // CREATE UNIQUE CLIENT MAP
    // -------------------------------------------------

    updateProgress(
        10,
        "Preparing clients..."
    );


    const clientMap =
        new Map();


    rows.forEach(row => {

        if (!row.client_id)
            return;


        const clientId =
            String(row.client_id);


        if (!clientMap.has(clientId)) {

            clientMap.set(
                clientId,
                row
            );

        }

    });


    const clientIds =
        [...clientMap.keys()];


    // -------------------------------------------------
    // FIND EXISTING CLIENTS
    // -------------------------------------------------

    updateProgress(
        15,
        "Checking existing clients..."
    );


    const existingClients =
        new Map();


    const CHUNK_SIZE = 500;


    for (
        let i = 0;
        i < clientIds.length;
        i += CHUNK_SIZE
    ) {

        const chunk =
            clientIds.slice(
                i,
                i + CHUNK_SIZE
            );


        const {
            data,
            error
        } =
            await supabase
                .from("clients")
                .select(
                    "id, external_client_id"
                )
                .in(
                    "external_client_id",
                    chunk
                );


        if (error)
            throw error;


        (data || []).forEach(client => {

            existingClients.set(
                client.external_client_id,
                client.id
            );

        });

    }


    // -------------------------------------------------
    // CREATE MISSING DEMO CLIENTS
    // -------------------------------------------------

    updateProgress(
        25,
        "Creating new demo clients..."
    );


    const newClients = [];


    clientMap.forEach(
        (row, externalClientId) => {

            if (
                existingClients.has(
                    externalClientId
                )
            ) {

                return;

            }


            newClients.push({

                external_client_id:
                    externalClientId,

                full_name:
                    `Demo Client ${externalClientId}`,

                mobile:
                    generateDemoMobile(
                        externalClientId
                    ),

                email:
                    `${externalClientId.toLowerCase()}@demo.moneymentor.local`,

                city:
                    row.merchant_city ||
                    extractCity(
                        row.address
                    ) ||
                    "Unknown",

                status:
                    "Active",

                source_type:
                    "demo"

            });

        }
    );


    if (newClients.length) {

        for (
            let i = 0;
            i < newClients.length;
            i += CHUNK_SIZE
        ) {

            const batch =
                newClients.slice(
                    i,
                    i + CHUNK_SIZE
                );


            const {
                data,
                error
            } =
                await supabase
                    .from("clients")
                    .insert(batch)
                    .select(
                        "id, external_client_id"
                    );


            if (error)
                throw error;


            (data || []).forEach(client => {

                existingClients.set(
                    client.external_client_id,
                    client.id
                );

            });

        }

    }


    // -------------------------------------------------
    // FINANCIAL PROFILES
    // -------------------------------------------------

    updateProgress(
        45,
        "Importing financial profiles..."
    );


    const financialMap =
        new Map();


    rows.forEach(row => {

        if (!row.client_id)
            return;


        const externalId =
            String(row.client_id);


        const clientUUID =
            existingClients.get(
                externalId
            );


        if (!clientUUID)
            return;


        financialMap.set(
            externalId,
            {

                client_id:
                    clientUUID,

                current_age:
                    toNumber(
                        row.current_age
                    ),

                birth_year:
                    toNumber(
                        row.birth_year
                    ),

                birth_month:
                    toNumber(
                        row.birth_month
                    ),

                gender:
                    row.gender || null,

                address:
                    row.address || null,

                zip:
                    row.zip
                        ? String(row.zip)
                        : null,

                per_capita_income:
                    toNumber(
                        row.per_capita_income
                    ),

                yearly_income:
                    toNumber(
                        row.yearly_income
                    ),

                total_debt:
                    toNumber(
                        row.total_debt
                    ),

                credit_score:
                    toNumber(
                        row.credit_score
                    ),

                num_credit_cards:
                    toNumber(
                        row.num_credit_cards
                    ),

                source_type:
                    "demo"

            }
        );

    });


    const financialProfiles =
        [...financialMap.values()];


    await upsertInBatches(
        "financial_profiles",
        financialProfiles,
        "client_id"
    );


    // -------------------------------------------------
    // CARDS
    // -------------------------------------------------

    updateProgress(
        60,
        "Importing cards..."
    );


    const cardMap =
        new Map();


    rows.forEach(row => {

        if (
            !row.card_id ||
            !row.client_id
        )
            return;


        const externalClientId =
            String(row.client_id);


        const clientUUID =
            existingClients.get(
                externalClientId
            );


        if (!clientUUID)
            return;


        const cardId =
            String(row.card_id);


        if (!cardMap.has(cardId)) {

            cardMap.set(
                cardId,
                {

                    card_id:
                        cardId,

                    client_id:
                        clientUUID,

                    source_type:
                        "demo"

                }
            );

        }

    });


    const cards =
        [...cardMap.values()];


    await upsertInBatches(
        "client_cards",
        cards,
        "card_id"
    );


    // -------------------------------------------------
    // GET CARD UUIDS
    // -------------------------------------------------

    updateProgress(
        70,
        "Linking transactions to cards..."
    );


    const cardUUIDMap =
        new Map();


    const cardIds =
        cards.map(
            card =>
                card.card_id
        );


    for (
        let i = 0;
        i < cardIds.length;
        i += CHUNK_SIZE
    ) {

        const chunk =
            cardIds.slice(
                i,
                i + CHUNK_SIZE
            );


        const {
            data,
            error
        } =
            await supabase
                .from("client_cards")
                .select(
                    "id, card_id"
                )
                .in(
                    "card_id",
                    chunk
                );


        if (error)
            throw error;


        (data || []).forEach(card => {

            cardUUIDMap.set(
                card.card_id,
                card.id
            );

        });

    }


    // -------------------------------------------------
    // TRANSACTIONS
    // -------------------------------------------------

    updateProgress(
        80,
        "Importing transactions..."
    );


    const transactionMap =
        new Map();


    rows.forEach(row => {

        if (
            !row.transaction_id ||
            !row.client_id
        )
            return;


        const transactionId =
            String(
                row.transaction_id
            );


        if (
            transactionMap.has(
                transactionId
            )
        ) {

            return;

        }


        const clientUUID =
            existingClients.get(
                String(row.client_id)
            );


        if (!clientUUID)
            return;


        const cardUUID =
            row.card_id
                ? cardUUIDMap.get(
                    String(row.card_id)
                )
                : null;


        transactionMap.set(
            transactionId,
            {

                transaction_id:
                    transactionId,

                client_id:
                    clientUUID,

                card_id:
                    cardUUID || null,

                transaction_date:
                    normalizeDate(
                        row.date
                    ),

                amount:
                    toNumber(
                        row.amount
                    ),

                use_chip:
                    row.use_chip || null,

                merchant_id:
                    row.merchant_id
                        ? String(
                            row.merchant_id
                        )
                        : null,

                merchant_city:
                    row.merchant_city ||
                    null,

                merchant_state:
                    row.merchant_state ||
                    null,

                zip:
                    row.zip
                        ? String(row.zip)
                        : null,

                source_type:
                    "demo"

            }
        );

    });


    const transactions =
        [...transactionMap.values()];


    await upsertInBatches(
        "transactions",
        transactions,
        "transaction_id"
    );


    // -------------------------------------------------
    // AUDIT LOG
    // -------------------------------------------------

    updateProgress(
        95,
        "Creating audit log..."
    );


    await supabase
        .from("audit_logs")
        .insert({

            user_id:
                user.id,

            action:
                "IMPORT",

            entity:
                "financial_data",

            entity_id:
                null,

            metadata: {

                file_name:
                    selectedFileObject
                        ?.name || null,

                records:
                    rows.length,

                clients:
                    clientIds.length,

                cards:
                    cards.length,

                transactions:
                    transactions.length,

                source: "demo"

            }

        });

    const jobResult = await supabase.from("import_jobs").update({ status: "Success", successful_rows: rows.length, completed_at: new Date().toISOString() }).eq("id", importJob.id);
    if (jobResult.error) console.warn("Import job update failed", jobResult.error);
    activeImportJobId = null;


    updateProgress(
        100,
        "Import completed."
    );


    return {

        totalRows:
            rows.length,

        clients:
            clientIds.length,

        newClients:
            newClients.length,

        existingClients:
            existingClients.size -
            newClients.length,

        cards:
            cards.length,

        transactions:
            transactions.length

    };

}

function setPreviewHeaders(headers) {
    document.querySelector("#previewCard thead").innerHTML = `<tr>${headers.map(header => `<th>${escapeHTML(header)}</th>`).join("")}</tr>`;
}

function generateLeadPreview(rows) {
    const unique = new Set(rows.map(row => row.ID).filter(Boolean));
    const approved = rows.filter(row => String(row.Approved) === "1").length;
    const contacted = rows.filter(row => String(row.Contacted).toUpperCase() === "Y").length;
    const totalLoan = rows.reduce((sum, row) => sum + (toNumber(row.Loan_Amount) || 0), 0);
    importStats.innerHTML = `<div class="stat-card"><strong>${rows.length.toLocaleString()}</strong><span>Total leads</span></div><div class="stat-card"><strong>${unique.size.toLocaleString()}</strong><span>Unique application IDs</span></div><div class="stat-card"><strong>${approved.toLocaleString()}</strong><span>Qualified leads</span></div><div class="stat-card"><strong>${contacted.toLocaleString()}</strong><span>Contacted</span></div><div class="stat-card"><strong>₹${formatNumber(totalLoan)}</strong><span>Requested loan amount</span></div>`;
    setPreviewHeaders(["Application ID", "City code", "Monthly income", "Loan amount", "Contacted", "Source", "Approval"]);
    previewTableBody.innerHTML = rows.slice(0, 20).map(row => `<tr><td>${escapeHTML(row.ID)}</td><td>${escapeHTML(row.City_Code)}</td><td>₹${formatNumber(row.Monthly_Income)}</td><td>₹${formatNumber(row.Loan_Amount)}</td><td>${escapeHTML(row.Contacted)}</td><td>${escapeHTML(row.Source)}</td><td>${escapeHTML(row.Approved)}</td></tr>`).join("");
    previewCount.textContent = `Showing ${Math.min(20, rows.length)} of ${rows.length.toLocaleString()} leads.`;
    previewCard.style.display = "block";
}

function generateInvestmentPreview(rows) {
    const avenues = new Set(rows.map(row => row.Avenue).filter(Boolean));
    importStats.innerHTML = `<div class="stat-card"><strong>${rows.length.toLocaleString()}</strong><span>Investment profiles</span></div><div class="stat-card"><strong>${avenues.size.toLocaleString()}</strong><span>Preferred avenues</span></div><div class="stat-card"><strong>${[...avenues].map(escapeHTML).join(", ") || "—"}</strong><span>Available products</span></div>`;
    setPreviewHeaders(["Gender", "Age", "Avenue", "Objective", "Purpose", "Duration", "Source"]);
    previewTableBody.innerHTML = rows.slice(0, 20).map(row => `<tr><td>${escapeHTML(row.gender)}</td><td>${escapeHTML(row.age)}</td><td>${escapeHTML(row.Avenue)}</td><td>${escapeHTML(row.Objective)}</td><td>${escapeHTML(row.Purpose)}</td><td>${escapeHTML(row.Duration)}</td><td>${escapeHTML(row.Source)}</td></tr>`).join("");
    previewCount.textContent = `Showing ${Math.min(20, rows.length)} of ${rows.length.toLocaleString()} investment profiles.`;
    previewCard.style.display = "block";
}


async function finishImportJob(jobId, userId, rows, entity) {
    const jobResult = await supabase.from("import_jobs").update({
        status: "Success", successful_rows: rows, completed_at: new Date().toISOString()
    }).eq("id", jobId);
    if (jobResult.error) console.warn("Import job update failed", jobResult.error);
    const auditResult = await supabase.from("audit_logs").insert({
        user_id: userId, action: "IMPORT", entity, metadata: { rows, source: "demo" }
    });
    if (auditResult.error) console.warn("Audit log write failed", auditResult.error);
    activeImportJobId = null;
}

async function importLeadDataset(rows) {
    updateProgress(15, "Preparing demo leads...");
    const byId = new Map();
    rows.forEach(row => { if (row.ID && !byId.has(String(row.ID))) byId.set(String(row.ID), row); });
    const leads = [...byId.entries()].map(([id, row]) => ({
        external_lead_id: id,
        full_name: `Demo Lead ${id}`,
        mobile: generateDemoMobile(id),
        source: row.Source || "dataset",
        product_interest: "Loan",
        expected_investment: toNumber(row.Loan_Amount),
        status: row.Approved === "1" ? "Qualified" : row.Contacted === "Y" ? "Contacted" : "New",
        lead_score: Math.min(100, Math.max(0, toNumber(row.Var1) || 0)),
        source_type: "demo"
    }));
    updateProgress(35, `Importing ${leads.length.toLocaleString()} demo leads in batches...`);
    await upsertInBatches("leads", leads, "external_lead_id");
    updateProgress(100, "Lead import completed.");
    return { totalRows: rows.length, clients: 0, newClients: leads.length, existingClients: 0, cards: 0, transactions: 0, kind: "leads" };
}

async function importInvestmentDataset(rows) {
    updateProgress(20, "Preparing demo investment profiles...");
    const investments = rows.map((row, index) => ({
        import_key: `finance-demo-${index + 1}`,
        product: row.Avenue || "Investment preference",
        provider: row.Source || null,
        scheme: row.Objective || null,
        investment_type: row.Purpose || null,
        invested_value: 0,
        current_value: 0,
        status: "Active",
        source_type: "demo"
    }));
    updateProgress(55, "Importing demo investment profiles...");
    await upsertInBatches("investments", investments, "import_key");
    updateProgress(100, "Investment import completed.");
    return { totalRows: rows.length, clients: 0, newClients: 0, existingClients: 0, cards: 0, transactions: investments.length, kind: "investments" };
}


// =====================================================
// BATCH UPSERT
// =====================================================

async function upsertInBatches(
    table,
    rows,
    conflictColumn
) {

    if (!rows.length)
        return;


    const BATCH_SIZE = 500;


    for (
        let i = 0;
        i < rows.length;
        i += BATCH_SIZE
    ) {

        if (cancelRequested) throw new Error("Import cancelled. Completed batches remain safely imported.");

        const batch =
            rows.slice(
                i,
                i + BATCH_SIZE
            );


        const {
            error
        } =
            await supabase
                .from(table)
                .upsert(
                    batch,
                    {
                        onConflict:
                            conflictColumn
                    }
                );


        if (error)
            throw error;

    }

}


// =====================================================
// DEMO MOBILE NUMBER
// =====================================================

function generateDemoMobile(
    externalClientId
) {

    const digits =
        externalClientId
            .replace(/\D/g, "");

    const suffix =
        digits
            .slice(-8)
            .padStart(
                8,
                "0"
            );

    return `9999${suffix}`;
}


// =====================================================
// CITY
// =====================================================

function extractCity(address) {

    if (!address)
        return null;


    const parts =
        String(address)
            .split(",");


    if (parts.length >= 2) {

        return parts[
            parts.length - 2
        ].trim();

    }


    return null;

}


// =====================================================
// NUMBER
// =====================================================

function toNumber(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {

        return null;

    }


    const number =
        Number(
            String(value)
                .replace(/,/g, "")
                .replace(/₹/g, "")
                .trim()
        );


    return Number.isFinite(number)
        ? number
        : null;

}


// =====================================================
// DATE
// =====================================================

function normalizeDate(value) {

    if (!value)
        return null;


    // YYYY-MM-DD
    if (
        /^\d{4}-\d{2}-\d{2}$/
            .test(String(value))
    ) {

        return String(value);

    }


    const date =
        new Date(value);


    if (
        Number.isNaN(
            date.getTime()
        )
    ) {

        return null;

    }


    return date
        .toISOString()
        .split("T")[0];

}


// =====================================================
// NUMBER FORMAT
// =====================================================

function formatNumber(value) {

    const number =
        Number(value);


    if (!Number.isFinite(number))
        return "0";


    return number.toLocaleString(
        "en-IN",
        {
            maximumFractionDigits: 2
        }
    );

}


// =====================================================
// ESCAPE HTML
// =====================================================

function escapeHTML(value) {

    if (
        value === null ||
        value === undefined
    ) {

        return "";

    }


    return String(value)
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );

}


// =====================================================
// PROGRESS
// =====================================================

function updateProgress(
    percentage,
    message
) {

    progressBar.style.width =
        `${percentage}%`;

    progressText.textContent =
        message;

}


// =====================================================
// SUCCESS
// =====================================================

function showImportSuccess(
    data
) {

    resultCard.style.display =
        "block";


    resultContent.innerHTML = `

        <div class="success-message">

            <h2>
                ✓ Import Successful
            </h2>

            <div class="stats-grid">

                <div class="stat-card">
                    <strong>
                        ${data.totalRows.toLocaleString()}
                    </strong>
                    <span>
                        Records
                    </span>
                </div>

                <div class="stat-card">
                    <strong>
                        ${data.clients.toLocaleString()}
                    </strong>
                    <span>
                        Clients
                    </span>
                </div>

                <div class="stat-card">
                    <strong>
                        ${data.newClients.toLocaleString()}
                    </strong>
                    <span>
                        ${data.kind === "leads" ? "Demo Leads" : "New Demo Clients"}
                    </span>
                </div>

                <div class="stat-card">
                    <strong>
                        ${(data.kind === "investments" ? data.transactions : data.cards).toLocaleString()}
                    </strong>
                    <span>
                        ${data.kind === "investments" ? "Imported Investments" : "Cards"}
                    </span>
                </div>

                <div class="stat-card">
                    <strong>
                        ${data.transactions.toLocaleString()}
                    </strong>
                    <span>
                        Transactions
                    </span>
                </div>

            </div>


            <div class="form-actions">

                <a
                    href="clients.html"
                    class="btn-primary"
                >
                    View Clients
                </a>

                <a
                    href="dashboard.html"
                    class="btn-secondary"
                >
                    Go to Dashboard
                </a>

            </div>

        </div>

    `;

}


// =====================================================
// ERROR
// =====================================================

function showImportError(
    error
) {

    resultCard.style.display =
        "block";


    resultContent.innerHTML = `

        <div class="error-message">

            <h2>
                Import Failed
            </h2>

            <p>
                ${escapeHTML(
                    error.message
                )}
            </p>

            <p>
                Check the browser console
                for additional details.
            </p>

        </div>

    `;

}


// =====================================================
// RESET
// =====================================================

function resetInterface() {

    validationCard.style.display =
        "none";

    previewCard.style.display =
        "none";

    progressCard.style.display =
        "none";

    resultCard.style.display =
        "none";

    validationResult.innerHTML =
        "";

    previewTableBody.innerHTML =
        "";

    importStats.innerHTML =
        "";

}


// =====================================================
// CANCEL
// =====================================================

cancelImportBtn.addEventListener(
    "click",
    () => {

        if (importDataBtn.disabled) {
            cancelRequested = true;
            cancelImportBtn.disabled = true;
            progressText.textContent = "Cancelling after the current batch…";
            return;
        }

        importedRows = [];

        selectedFileObject = null;

        fileInput.value = "";

        selectedFile.textContent =
            "No file selected";

        resetInterface();

    }
); 

}

init();

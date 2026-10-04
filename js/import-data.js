import { db, requireUser } from "./supabase.js";

let supabase;

// =====================================================
// DATASET DEFINITIONS
// =====================================================

const FINANCIAL_REQUIRED_COLUMNS = [
    // These are the only fields actually required by the financial importer.
    // All other customer/card/merchant fields are optional and may be null.
    "client_id",
    "transaction_id",
    "date",
    "amount"
];

const DATASETS = {
    financial: {
        label: "financial dataset",
        required: FINANCIAL_REQUIRED_COLUMNS,
        aliases: {
            id: ["id", "index", "user_id", "person_id"],
            current_age: ["current_age", "currentage"],
            birth_year: ["birth_year", "birthyear"],
            birth_month: ["birth_month", "birthmonth"],
            gender: ["gender", "sex"],
            address: ["address", "home_address", "street_address"],
            per_capita_income: [
                "per_capita_income",
                "percapitaincome",
                "income_per_capita"
            ],
            yearly_income: [
                "yearly_income",
                "yearlyincome",
                "annual_income",
                "annualincome"
            ],
            total_debt: [
                "total_debt",
                "totaldebt",
                "debt"
            ],
            credit_score: [
                "credit_score",
                "creditscore",
                "credit"
            ],
            num_credit_cards: [
                "num_credit_cards",
                "numcreditcards",
                "number_of_credit_cards",
                "numberofcreditcards"
            ],
            transaction_id: [
                "transaction_id",
                "transactionid",
                "txn_id",
                "tx_id"
            ],
            date: [
                "date",
                "transaction_date",
                "transactiondate",
                "txn_date"
            ],
            client_id: [
                "client_id",
                "clientid",
                "customer_id",
                "customerid",
                "user_customer_id"
            ],
            card_id: [
                "card_id",
                "cardid"
            ],
            amount: [
                "amount",
                "transaction_amount",
                "transactionamount",
                "txn_amount"
            ],
            use_chip: [
                "use_chip",
                "usechip",
                "chip_usage",
                "chipuse"
            ],
            merchant_id: [
                "merchant_id",
                "merchantid"
            ],
            merchant_city: [
                "merchant_city",
                "merchantcity"
            ],
            merchant_state: [
                "merchant_state",
                "merchantstate"
            ],
            zip: [
                "zip",
                "zipcode",
                "zip_code",
                "postal_code",
                "postalcode"
            ]
        }
    },

    leads: {
        label: "lead dataset",
        required: [
            "ID",
            "Lead_Creation_Date",
            "City_Code",
            "Monthly_Income",
            "Contacted",
            "Source",
            "Loan_Amount",
            "Approved"
        ],
        aliases: {
            ID: [
                "id",
                "ID",
                "lead_id",
                "application_id"
            ],
            Lead_Creation_Date: [
                "lead_creation_date",
                "leadcreationdate",
                "creation_date",
                "date"
            ],
            City_Code: [
                "city_code",
                "citycode"
            ],
            Monthly_Income: [
                "monthly_income",
                "monthlyincome",
                "income"
            ],
            Contacted: [
                "contacted",
                "contact"
            ],
            Source: [
                "source",
                "lead_source"
            ],
            Loan_Amount: [
                "loan_amount",
                "loanamount",
                "requested_loan_amount"
            ],
            Approved: [
                "approved",
                "approval",
                "is_approved"
            ]
        }
    },

    investments: {
        label: "investment-preference dataset",
        required: [
            "gender",
            "age",
            "Avenue",
            "Factor",
            "Objective",
            "Purpose",
            "Duration",
            "Source"
        ],
        aliases: {
            gender: [
                "gender",
                "sex"
            ],
            age: [
                "age",
                "current_age"
            ],
            Avenue: [
                "avenue",
                "investment_avenue",
                "investment_type"
            ],
            Factor: [
                "factor",
                "preferred_factor"
            ],
            Objective: [
                "objective",
                "investment_objective"
            ],
            Purpose: [
                "purpose",
                "investment_purpose"
            ],
            Duration: [
                "duration",
                "investment_duration"
            ],
            Source: [
                "source",
                "information_source"
            ]
        }
    }
};

// =====================================================
// INITIALIZATION
// =====================================================

async function init() {

    await requireUser();

    supabase = await db();

    // =====================================================
    // DOM ELEMENTS
    // =====================================================

    const fileInput =
        document.getElementById("fileInput");

    const datasetTypeInput =
        document.getElementById("datasetType");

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
    // DOM CHECK
    // =====================================================

    if (
        !fileInput ||
        !datasetTypeInput ||
        !selectFileBtn ||
        !selectedFile ||
        !uploadArea ||
        !validationCard ||
        !validationResult ||
        !previewCard ||
        !importStats ||
        !previewTableBody ||
        !previewCount ||
        !cancelImportBtn ||
        !importDataBtn ||
        !progressCard ||
        !progressBar ||
        !progressText ||
        !resultCard ||
        !resultContent
    ) {
        console.error(
            "Import page: one or more required DOM elements are missing."
        );

        return;
    }

    // =====================================================
    // STATE
    // =====================================================

    let importedRows = [];

    let selectedFileObject = null;

    let cancelRequested = false;

    let activeImportJobId = null;

    // =====================================================
    // COLUMN NORMALIZATION
    // =====================================================

    function normalizeColumnName(value) {

        return String(value ?? "")
            .replace(/^\uFEFF/, "")
            .replace(/[\u200B-\u200D\u2060]/g, "")
            .trim()
            .toLowerCase()
            .replace(/[\s\-./]+/g, "_")
            .replace(/[^a-z0-9_]/g, "")
            .replace(/_+/g, "_")
            .replace(/^_+|_+$/g, "");
    }

    // =====================================================
    // BUILD ALIAS LOOKUP
    // =====================================================

    function buildAliasLookup(datasetKey) {

        const definition =
            DATASETS[datasetKey];

        const lookup =
            new Map();

        Object.entries(
            definition.aliases
        ).forEach(
            ([canonical, aliases]) => {

                [
                    canonical,
                    ...aliases
                ].forEach(alias => {

                    lookup.set(
                        normalizeColumnName(alias),
                        canonical
                    );

                });

            }
        );

        return lookup;
    }

    // =====================================================
    // CANONICALIZE ROWS
    // =====================================================

    function canonicalizeRows(
        rows,
        datasetKey
    ) {

        if (!rows.length)
            return rows;

        const lookup =
            buildAliasLookup(
                datasetKey
            );

        return rows.map(row => {

            const normalized = {};

            // Keep original values / headers
            Object.entries(row)
                .forEach(
                    ([key, value]) => {

                        normalized[key] =
                            value;

                    }
                );

            // Add canonical names
            Object.entries(row)
                .forEach(
                    ([key, value]) => {

                        const canonical =
                            lookup.get(
                                normalizeColumnName(
                                    key
                                )
                            );

                        if (!canonical)
                            return;

                        if (
                            !(
                                canonical
                                in
                                normalized
                            ) ||
                            normalized[
                                canonical
                            ] === null ||
                            normalized[
                                canonical
                            ] === ""
                        ) {

                            normalized[
                                canonical
                            ] = value;

                        }

                    }
                );

            return normalized;

        });
    }

    // =====================================================
    // HEADER SCORE
    // =====================================================

    function scoreHeaderRow(
        row,
        datasetKey
    ) {

        const aliases =
            buildAliasLookup(
                datasetKey
            );

        return row.reduce(
            (score, cell) => {

                return score +
                    (
                        aliases.has(
                            normalizeColumnName(
                                cell
                            )
                        )
                            ? 1
                            : 0
                    );

            },
            0
        );
    }

    // =====================================================
    // FIND HEADER ROW
    // =====================================================

    function findHeaderRow(
        worksheet,
        datasetKey
    ) {

        const matrix =
            XLSX.utils.sheet_to_json(
                worksheet,
                {
                    header: 1,
                    defval: null,
                    raw: false,
                    blankrows: false
                }
            );

        if (!matrix.length)
            return 0;

        let bestIndex = 0;

        let bestScore =
            scoreHeaderRow(
                matrix[0],
                datasetKey
            );

        matrix
            .slice(1, 25)
            .forEach(
                (row, index) => {

                    const actualIndex =
                        index + 1;

                    const score =
                        scoreHeaderRow(
                            row,
                            datasetKey
                        );

                    if (
                        score >
                        bestScore
                    ) {

                        bestScore =
                            score;

                        bestIndex =
                            actualIndex;

                    }

                }
            );

        return bestIndex;
    }

    // =====================================================
    // PARSE SHEET
    // =====================================================

    function parseSheetRows(
        worksheet,
        datasetKey
    ) {

        const headerRow =
            findHeaderRow(
                worksheet,
                datasetKey
            );

        const rows =
            XLSX.utils.sheet_to_json(
                worksheet,
                {
                    defval: null,
                    raw: false,
                    blankrows: false,
                    range: headerRow
                }
            );

        return canonicalizeRows(
            rows,
            datasetKey
        );
    }

    // =====================================================
    // DETECT COLUMNS
    // =====================================================

    function getDetectedColumns(
        rows
    ) {

        return Object.keys(
            rows[0] || {}
        );
    }

    // =====================================================
    // CHECK DATASET MATCH
    // =====================================================

    function datasetMatchesColumns(
        datasetKey,
        columns
    ) {

        const definition =
            DATASETS[datasetKey];

        const columnSet =
            new Set(
                columns.map(
                    normalizeColumnName
                )
            );

        return definition.required.every(
            requiredColumn => {

                const aliases = [
                    requiredColumn,
                    ...(
                        definition.aliases[
                            requiredColumn
                        ] || []
                    )
                ];

                return aliases.some(
                    alias =>
                        columnSet.has(
                            normalizeColumnName(
                                alias
                            )
                        )
                );
            }
        );
    }

    // =====================================================
    // DETECT DATASET
    // =====================================================

    function detectDataset(
        columns
    ) {

        const matches =
            Object.keys(DATASETS)
                .map(key => ({
                    key,
                    match:
                        datasetMatchesColumns(
                            key,
                            columns
                        )
                }))
                .filter(
                    item =>
                        item.match
                );

        return matches.length
            ? matches[0].key
            : null;
    }

    // =====================================================
    // FIND BEST HEADER ACROSS DATASETS
    // =====================================================

    function findBestHeaderRowAcrossDatasets(
        matrix
    ) {

        let bestIndex = 0;

        let bestScore = -1;

        const datasetKeys =
            Object.keys(
                DATASETS
            );

        matrix
            .slice(0, 25)
            .forEach(
                (row, index) => {

                    const score =
                        datasetKeys.reduce(
                            (
                                maxScore,
                                datasetKey
                            ) => {

                                return Math.max(
                                    maxScore,
                                    scoreHeaderRow(
                                        row,
                                        datasetKey
                                    )
                                );

                            },
                            0
                        );

                    if (
                        score >
                        bestScore
                    ) {

                        bestScore =
                            score;

                        bestIndex =
                            index;

                    }

                }
            );

        return bestIndex;
    }

    // =====================================================
    // VALIDATE COLUMNS
    // =====================================================

    function validateColumns(
        rows,
        preferredDatasetKey =
            datasetTypeInput.value
    ) {

        const columns =
            getDetectedColumns(
                rows
            );

        const detectedDataset =
            detectDataset(
                columns
            );

        /*
         * Automatically use the detected dataset.
         * This fixes cases where the dropdown is left
         * on the wrong dataset.
         */

        const datasetKey =
            detectedDataset ||
            preferredDatasetKey ||
            "financial";

        datasetTypeInput.value =
            datasetKey;

        const definition =
            DATASETS[
                datasetKey
            ];

        const normalizedColumns =
            new Set(
                columns.map(
                    normalizeColumnName
                )
            );

        const missingColumns =
            definition.required.filter(
                requiredColumn => {

                    const aliases = [
                        requiredColumn,
                        ...(
                            definition.aliases[
                                requiredColumn
                            ] || []
                        )
                    ];

                    return !aliases.some(
                        alias =>
                            normalizedColumns.has(
                                normalizeColumnName(
                                    alias
                                )
                            )
                    );
                }
            );

        if (
            missingColumns.length >
            0
        ) {

            validationResult.innerHTML = `

                <div class="error-message">

                    <strong>
                        Invalid file structure
                    </strong>

                    <p>
                        The uploaded file does not
                        match the selected dataset.
                    </p>

                    <p>
                        <strong>
                            Missing columns:
                        </strong>
                    </p>

                    <ul>

                        ${
                            missingColumns
                                .map(
                                    column =>
                                        `
                                        <li>
                                            ${escapeHTML(
                                                column
                                            )}
                                        </li>
                                        `
                                )
                                .join("")
                        }

                    </ul>

                    <p>
                        <strong>
                            Detected columns:
                        </strong>
                    </p>

                    <p>
                        ${
                            columns
                                .map(
                                    escapeHTML
                                )
                                .join(", ")
                            ||
                            "No headers detected"
                        }
                    </p>

                    <small>
                        Headers are normalized
                        automatically, including
                        spaces, hyphens,
                        capitalization and
                        BOM/invisible characters.
                    </small>

                </div>

            `;

            return false;
        }

        importedRows =
            canonicalizeRows(
                importedRows,
                datasetKey
            );

        validationResult.innerHTML = `

            <div class="success-message">

                ✓
                ${escapeHTML(
                    definition.label
                )}
                structure is valid.

                <br>

                <small>
                    ${columns.length}
                    columns detected.
                </small>

            </div>

        `;

        generatePreview(
            importedRows
        );

        return true;
    }

    // =====================================================
    // PROCESS FILE
    // =====================================================

    async function processFile(
        file
    ) {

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
                        cellDates: true,
                        raw: false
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

            const firstSheet =
                workbook.Sheets[
                    workbook.SheetNames[0]
                ];

            const rawMatrix =
                XLSX.utils.sheet_to_json(
                    firstSheet,
                    {
                        header: 1,
                        defval: null,
                        raw: false,
                        blankrows: false
                    }
                );

            if (
                !rawMatrix.length
            ) {

                throw new Error(
                    "The uploaded file contains no records."
                );
            }

            const bestHeaderRow =
                findBestHeaderRowAcrossDatasets(
                    rawMatrix
                );

            const possibleDataset =
                detectDataset(
                    rawMatrix[
                        bestHeaderRow
                    ] || []
                );

            const datasetKey =
                possibleDataset ||
                datasetTypeInput.value ||
                "financial";

            const rows =
                parseSheetRows(
                    firstSheet,
                    datasetKey
                );

            if (
                !rows.length
            ) {

                throw new Error(
                    "The uploaded file contains no records."
                );
            }

            importedRows =
                canonicalizeRows(
                    rows,
                    datasetKey
                );

            validateColumns(
                importedRows,
                datasetTypeInput.value
            );

        } catch (error) {

            console.error(
                error
            );

            validationResult.innerHTML = `

                <div class="error-message">

                    <strong>
                        Unable to read file
                    </strong>

                    <p>
                        ${escapeHTML(
                            error.message
                        )}
                    </p>

                </div>

            `;
        }
    }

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
    // FILE INPUT
    // =====================================================

    fileInput.addEventListener(
        "change",
        async event => {

            const file =
                event.target.files?.[0];

            if (!file)
                return;

            selectedFileObject =
                file;

            selectedFile.textContent =
                file.name;

            await processFile(
                file
            );
        }
    );

    // =====================================================
    // DATASET SELECTOR
    // =====================================================

    datasetTypeInput.addEventListener(
        "change",
        async () => {

            if (
                !selectedFileObject
            )
                return;

            await processFile(
                selectedFileObject
            );
        }
    );

    // =====================================================
    // DRAG OVER
    // =====================================================

    uploadArea.addEventListener(
        "dragover",
        event => {

            event.preventDefault();

            uploadArea.classList.add(
                "dragging"
            );
        }
    );

    // =====================================================
    // DRAG LEAVE
    // =====================================================

    uploadArea.addEventListener(
        "dragleave",
        () => {

            uploadArea.classList.remove(
                "dragging"
            );
        }
    );

    // =====================================================
    // DROP
    // =====================================================

    uploadArea.addEventListener(
        "drop",
        async event => {

            event.preventDefault();

            uploadArea.classList.remove(
                "dragging"
            );

            const file =
                event.dataTransfer.files?.[0];

            if (!file)
                return;

            selectedFileObject =
                file;

            selectedFile.textContent =
                file.name;

            await processFile(
                file
            );
        }
    );

    // =====================================================
    // PREVIEW
    // =====================================================

    function generatePreview(
        rows
    ) {

        const datasetKey =
            datasetTypeInput.value;

        if (
            datasetKey ===
            "leads"
        ) {

            generateLeadPreview(
                rows
            );

            return;
        }

        if (
            datasetKey ===
            "investments"
        ) {

            generateInvestmentPreview(
                rows
            );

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

        rows.forEach(
            row => {

                if (
                    row.client_id
                ) {

                    clients.add(
                        String(
                            row.client_id
                        )
                    );
                }

                if (
                    row.card_id
                ) {

                    cards.add(
                        String(
                            row.card_id
                        )
                    );
                }

                if (
                    row.transaction_id
                ) {

                    const transactionId =
                        String(
                            row.transaction_id
                        );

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

                if (
                    !row.client_id ||
                    !row.transaction_id
                ) {

                    invalid.push(
                        row
                    );
                }
            }
        );

        const dates =
            rows
                .map(
                    row =>
                        normalizeDate(
                            row.date
                        )
                )
                .filter(
                    Boolean
                )
                .sort();

        const totalAmount =
            rows.reduce(
                (
                    sum,
                    row
                ) => {

                    return sum +
                        (
                            toNumber(
                                row.amount
                            ) || 0
                        );

                },
                0
            );

        importStats.innerHTML = `

            <div class="stat-card">
                <strong>
                    ${rows.length.toLocaleString()}
                </strong>
                <span>
                    Total Records
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ${dates[0] || "—"}
                </strong>
                <span>
                    First transaction
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ₹${formatNumber(
                        totalAmount
                    )}
                </strong>
                <span>
                    Total transaction value
                </span>
            </div>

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

        setPreviewHeaders(
            [
                "Client ID",
                "Age",
                "Gender",
                "Yearly Income",
                "Total Debt",
                "Credit Score",
                "Card ID",
                "Transaction ID",
                "Amount",
                "Merchant City"
            ]
        );

        previewTableBody.innerHTML =
            "";

        rows
            .slice(0, 20)
            .forEach(
                row => {

                    const tr =
                        document.createElement(
                            "tr"
                        );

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

                    previewTableBody.appendChild(
                        tr
                    );
                }
            );

        previewCount.textContent =
            `Showing ${
                Math.min(
                    20,
                    rows.length
                )
            } of ${
                rows.length.toLocaleString()
            } records.`;

        previewCard.style.display =
            "block";
    }

    // =====================================================
    // PREVIEW HEADERS
    // =====================================================

    function setPreviewHeaders(
        headers
    ) {

        const thead =
            document.querySelector(
                "#previewCard thead"
            );

        if (!thead)
            return;

        thead.innerHTML = `

            <tr>

                ${
                    headers
                        .map(
                            header =>
                                `
                                <th>
                                    ${escapeHTML(
                                        header
                                    )}
                                </th>
                                `
                        )
                        .join("")
                }

            </tr>

        `;
    }

    // =====================================================
    // LEAD PREVIEW
    // =====================================================

    function generateLeadPreview(
        rows
    ) {

        const unique =
            new Set(
                rows
                    .map(
                        row =>
                            row.ID
                    )
                    .filter(
                        Boolean
                    )
            );

        const approved =
            rows.filter(
                row =>
                    String(
                        row.Approved
                    ).trim() === "1"
            ).length;

        const contacted =
            rows.filter(
                row =>
                    String(
                        row.Contacted
                    )
                        .trim()
                        .toUpperCase()
                        === "Y"
            ).length;

        const totalLoan =
            rows.reduce(
                (
                    sum,
                    row
                ) =>
                    sum +
                    (
                        toNumber(
                            row.Loan_Amount
                        ) || 0
                    ),
                0
            );

        importStats.innerHTML = `

            <div class="stat-card">
                <strong>
                    ${rows.length.toLocaleString()}
                </strong>
                <span>
                    Total leads
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ${unique.size.toLocaleString()}
                </strong>
                <span>
                    Unique application IDs
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ${approved.toLocaleString()}
                </strong>
                <span>
                    Qualified leads
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ${contacted.toLocaleString()}
                </strong>
                <span>
                    Contacted
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ₹${formatNumber(
                        totalLoan
                    )}
                </strong>
                <span>
                    Requested loan amount
                </span>
            </div>

        `;

        setPreviewHeaders(
            [
                "Application ID",
                "City code",
                "Monthly income",
                "Loan amount",
                "Contacted",
                "Source",
                "Approval"
            ]
        );

        previewTableBody.innerHTML =
            rows
                .slice(0, 20)
                .map(
                    row =>
                        `

                            <tr>

                                <td>
                                    ${escapeHTML(
                                        row.ID
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.City_Code
                                    )}
                                </td>

                                <td>
                                    ₹${formatNumber(
                                        row.Monthly_Income
                                    )}
                                </td>

                                <td>
                                    ₹${formatNumber(
                                        row.Loan_Amount
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Contacted
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Source
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Approved
                                    )}
                                </td>

                            </tr>

                        `
                )
                .join("");

        previewCount.textContent =
            `Showing ${
                Math.min(
                    20,
                    rows.length
                )
            } of ${
                rows.length.toLocaleString()
            } leads.`;

        previewCard.style.display =
            "block";
    }

    // =====================================================
    // INVESTMENT PREVIEW
    // =====================================================

    function generateInvestmentPreview(
        rows
    ) {

        const avenues =
            new Set(
                rows
                    .map(
                        row =>
                            row.Avenue
                    )
                    .filter(
                        Boolean
                    )
            );

        importStats.innerHTML = `

            <div class="stat-card">
                <strong>
                    ${rows.length.toLocaleString()}
                </strong>
                <span>
                    Investment profiles
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ${avenues.size.toLocaleString()}
                </strong>
                <span>
                    Preferred avenues
                </span>
            </div>

            <div class="stat-card">
                <strong>
                    ${
                        [...avenues]
                            .map(
                                escapeHTML
                            )
                            .join(", ")
                            ||
                        "—"
                    }
                </strong>
                <span>
                    Available products
                </span>
            </div>

        `;

        setPreviewHeaders(
            [
                "Gender",
                "Age",
                "Avenue",
                "Objective",
                "Purpose",
                "Duration",
                "Source"
            ]
        );

        previewTableBody.innerHTML =
            rows
                .slice(0, 20)
                .map(
                    row =>
                        `

                            <tr>

                                <td>
                                    ${escapeHTML(
                                        row.gender
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.age
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Avenue
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Objective
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Purpose
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Duration
                                    )}
                                </td>

                                <td>
                                    ${escapeHTML(
                                        row.Source
                                    )}
                                </td>

                            </tr>

                        `
                )
                .join("");

        previewCount.textContent =
            `Showing ${
                Math.min(
                    20,
                    rows.length
                )
            } of ${
                rows.length.toLocaleString()
            } investment profiles.`;

        previewCard.style.display =
            "block";
    }

    // =====================================================
    // IMPORT BUTTON
    // =====================================================

    importDataBtn.addEventListener(
        "click",
        async () => {

            if (
                !importedRows.length
            ) {

                alert(
                    "There is no data to import."
                );

                return;
            }

            importDataBtn.disabled =
                true;

            cancelRequested =
                false;

            cancelImportBtn.disabled =
                true;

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

                console.error(
                    error
                );

                if (
                    activeImportJobId
                ) {

                    await supabase
                        .from(
                            "import_jobs"
                        )
                        .update(
                            {
                                status:
                                    cancelRequested
                                        ? "Cancelled"
                                        : "Failed",

                                error_summary:
                                    String(
                                        error.message ||
                                        "Import failed"
                                    ).slice(
                                        0,
                                        500
                                    ),

                                completed_at:
                                    new Date()
                                        .toISOString()
                            }
                        )
                        .eq(
                            "id",
                            activeImportJobId
                        );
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
    // MAIN IMPORT
    // =====================================================

    async function importAllData(
        rows
    ) {

        updateProgress(
            5,
            "Preparing data..."
        );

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

        // =================================================
        // ADMIN CHECK
        // =================================================

        const {
            data: profile,
            error: profileError
        } =
            await supabase
                .from("profiles")
                .select("id, role")
                .eq(
                    "id",
                    user.id
                )
                .single();

        if (
            profileError ||
            !profile ||
            profile.role !== "ADMIN"
        ) {

            throw new Error(
                "Only an administrator can import demo data. Ask an administrator to verify your profile and role."
            );
        }

        // =================================================
        // IMPORT JOB
        // =================================================

        const {
            data: importJob,
            error: jobError
        } =
            await supabase
                .from("import_jobs")
                .insert(
                    {
                        filename:
                            selectedFileObject?.name ||
                            "Demo CSV",

                        source_type:
                            "demo",

                        status:
                            "Running",

                        total_rows:
                            rows.length,

                        created_by:
                            user.id
                    }
                )
                .select("id")
                .single();

        if (jobError)
            throw jobError;

        activeImportJobId =
            importJob.id;

        // =================================================
        // LEADS
        // =================================================

        if (
            datasetTypeInput.value ===
            "leads"
        ) {

            const result =
                await importLeadDataset(
                    rows
                );

            await finishImportJob(
                importJob.id,
                user.id,
                rows.length,
                "lead_data"
            );

            return result;
        }

        // =================================================
        // INVESTMENTS
        // =================================================

        if (
            datasetTypeInput.value ===
            "investments"
        ) {

            const result =
                await importInvestmentDataset(
                    rows
                );

            await finishImportJob(
                importJob.id,
                user.id,
                rows.length,
                "investment_data"
            );

            return result;
        }

        // =================================================
        // CREATE CLIENT MAP
        // =================================================

        updateProgress(
            10,
            "Preparing clients..."
        );

        const clientMap =
            new Map();

        rows.forEach(
            row => {

                if (
                    !row.client_id
                )
                    return;

                const clientId =
                    String(
                        row.client_id
                    );

                if (
                    !clientMap.has(
                        clientId
                    )
                ) {

                    clientMap.set(
                        clientId,
                        row
                    );
                }
            }
        );

        const clientIds =
            [
                ...clientMap.keys()
            ];

        // =================================================
        // FIND EXISTING CLIENTS
        // =================================================

        updateProgress(
            15,
            "Checking existing clients..."
        );

        const existingClients =
            new Map();

        const CHUNK_SIZE =
            500;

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

            (
                data || []
            ).forEach(
                client => {

                    existingClients.set(
                        client.external_client_id,
                        client.id
                    );
                }
            );
        }

        // =================================================
        // CREATE NEW CLIENTS
        // =================================================

        updateProgress(
            25,
            "Creating new demo clients..."
        );

        const newClients =
            [];

        clientMap.forEach(
            (
                row,
                externalClientId
            ) => {

                if (
                    existingClients.has(
                        externalClientId
                    )
                )
                    return;

                newClients.push(
                    {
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
                    }
                );
            }
        );

        if (
            newClients.length
        ) {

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
                        .insert(
                            batch
                        )
                        .select(
                            "id, external_client_id"
                        );

                if (error)
                    throw error;

                (
                    data || []
                ).forEach(
                    client => {

                        existingClients.set(
                            client.external_client_id,
                            client.id
                        );

                    }
                );
            }
        }

        // =================================================
        // FINANCIAL PROFILES
        // =================================================

        updateProgress(
            45,
            "Importing financial profiles..."
        );

        const financialMap =
            new Map();

        rows.forEach(
            row => {

                if (
                    !row.client_id
                )
                    return;

                const externalId =
                    String(
                        row.client_id
                    );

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
                            row.gender ||
                            null,

                        address:
                            row.address ||
                            null,

                        zip:
                            row.zip
                                ? String(
                                      row.zip
                                  )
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
            }
        );

        await upsertInBatches(
            "financial_profiles",
            [
                ...financialMap.values()
            ],
            "client_id"
        );

        // =================================================
        // CARDS
        // =================================================

        updateProgress(
            60,
            "Importing cards..."
        );

        const cardMap =
            new Map();

        rows.forEach(
            row => {

                if (
                    !row.card_id ||
                    !row.client_id
                )
                    return;

                const externalClientId =
                    String(
                        row.client_id
                    );

                const clientUUID =
                    existingClients.get(
                        externalClientId
                    );

                if (!clientUUID)
                    return;

                const cardId =
                    String(
                        row.card_id
                    );

                if (
                    !cardMap.has(
                        cardId
                    )
                ) {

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
            }
        );

        const cards =
            [
                ...cardMap.values()
            ];

        await upsertInBatches(
            "client_cards",
            cards,
            "card_id"
        );

        // =================================================
        // GET CARD UUIDS
        // =================================================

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
                    .from(
                        "client_cards"
                    )
                    .select(
                        "id, card_id"
                    )
                    .in(
                        "card_id",
                        chunk
                    );

            if (error)
                throw error;

            (
                data || []
            ).forEach(
                card => {

                    cardUUIDMap.set(
                        card.card_id,
                        card.id
                    );

                }
            );
        }

        // =================================================
        // TRANSACTIONS
        // =================================================

        updateProgress(
            80,
            "Importing transactions..."
        );

        const transactionMap =
            new Map();

        rows.forEach(
            row => {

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
                )
                    return;

                const clientUUID =
                    existingClients.get(
                        String(
                            row.client_id
                        )
                    );

                if (!clientUUID)
                    return;

                const cardUUID =
                    row.card_id
                        ? cardUUIDMap.get(
                              String(
                                  row.card_id
                              )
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
                            cardUUID ||
                            null,

                        transaction_date:
                            normalizeDate(
                                row.date
                            ),

                        amount:
                            toNumber(
                                row.amount
                            ),

                        use_chip:
                            row.use_chip ||
                            null,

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
                                ? String(
                                      row.zip
                                  )
                                : null,

                        source_type:
                            "demo"
                    }
                );
            }
        );

        const transactions =
            [
                ...transactionMap.values()
            ];

        await upsertInBatches(
            "transactions",
            transactions,
            "transaction_id"
        );

        // =================================================
        // AUDIT LOG
        // =================================================

        updateProgress(
            95,
            "Creating audit log..."
        );

        const {
            error: auditError
        } =
            await supabase
                .from("audit_logs")
                .insert(
                    {
                        user_id:
                            user.id,

                        action:
                            "IMPORT",

                        entity:
                            "financial_data",

                        entity_id:
                            null,

                        metadata:
                            {
                                file_name:
                                    selectedFileObject?.name ||
                                    null,

                                records:
                                    rows.length,

                                clients:
                                    clientIds.length,

                                cards:
                                    cards.length,

                                transactions:
                                    transactions.length,

                                source:
                                    "demo"
                            }
                    }
                );

        if (auditError) {

            console.warn(
                "Audit log write failed",
                auditError
            );
        }

        // =================================================
        // UPDATE IMPORT JOB
        // =================================================

        const jobResult =
            await supabase
                .from("import_jobs")
                .update(
                    {
                        status:
                            "Success",

                        successful_rows:
                            rows.length,

                        completed_at:
                            new Date()
                                .toISOString()
                    }
                )
                .eq(
                    "id",
                    importJob.id
                );

        if (
            jobResult.error
        ) {

            console.warn(
                "Import job update failed",
                jobResult.error
            );
        }

        activeImportJobId =
            null;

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
                Math.max(
                    0,
                    existingClients.size -
                    newClients.length
                ),

            cards:
                cards.length,

            transactions:
                transactions.length,

            kind:
                "financial"
        };
    }

    // =====================================================
    // IMPORT LEADS
    // =====================================================

    async function importLeadDataset(
        rows
    ) {

        updateProgress(
            15,
            "Preparing demo leads..."
        );

        const byId =
            new Map();

        rows.forEach(
            row => {

                if (
                    row.ID &&
                    !byId.has(
                        String(
                            row.ID
                        )
                    )
                ) {

                    byId.set(
                        String(
                            row.ID
                        ),
                        row
                    );
                }
            }
        );

        const leads =
            [
                ...byId.entries()
            ].map(
                (
                    [
                        id,
                        row
                    ]
                ) => ({

                    external_lead_id:
                        id,

                    full_name:
                        `Demo Lead ${id}`,

                    mobile:
                        generateDemoMobile(
                            id
                        ),

                    source:
                        row.Source ||
                        "dataset",

                    product_interest:
                        "Loan",

                    expected_investment:
                        toNumber(
                            row.Loan_Amount
                        ),

                    status:
                        String(
                            row.Approved
                        ).trim() === "1"

                            ? "Qualified"

                            : String(
                                  row.Contacted
                              )
                                  .trim()
                                  .toUpperCase() ===
                              "Y"

                                ? "Contacted"

                                : "New",

                    lead_score:
                        Math.min(
                            100,
                            Math.max(
                                0,
                                toNumber(
                                    row.Var1
                                ) || 0
                            )
                        ),

                    source_type:
                        "demo"
                })
            );

        updateProgress(
            35,
            `Importing ${
                leads.length.toLocaleString()
            } demo leads in batches...`
        );

        await upsertInBatches(
            "leads",
            leads,
            "external_lead_id"
        );

        updateProgress(
            100,
            "Lead import completed."
        );

        return {

            totalRows:
                rows.length,

            clients:
                0,

            newClients:
                leads.length,

            existingClients:
                0,

            cards:
                0,

            transactions:
                0,

            kind:
                "leads"
        };
    }

    // =====================================================
    // IMPORT INVESTMENTS
    // =====================================================

    async function importInvestmentDataset(
        rows
    ) {

        updateProgress(
            20,
            "Preparing demo investment profiles..."
        );

        const investments =
            rows.map(
                (
                    row,
                    index
                ) => ({

                    import_key:
                        `finance-demo-${index + 1}`,

                    product:
                        row.Avenue ||
                        "Investment preference",

                    provider:
                        row.Source ||
                        null,

                    scheme:
                        row.Objective ||
                        null,

                    investment_type:
                        row.Purpose ||
                        null,

                    invested_value:
                        0,

                    current_value:
                        0,

                    status:
                        "Active",

                    source_type:
                        "demo"
                })
            );

        updateProgress(
            55,
            "Importing demo investment profiles..."
        );

        await upsertInBatches(
            "investments",
            investments,
            "import_key"
        );

        updateProgress(
            100,
            "Investment import completed."
        );

        return {

            totalRows:
                rows.length,

            clients:
                0,

            newClients:
                0,

            existingClients:
                0,

            cards:
                0,

            transactions:
                investments.length,

            kind:
                "investments"
        };
    }

    // =====================================================
    // BATCH UPSERT
    // =====================================================

    async function upsertInBatches(
        table,
        rows,
        conflictColumn
    ) {

        if (
            !rows.length
        )
            return;

        const BATCH_SIZE =
            500;

        for (
            let i = 0;
            i < rows.length;
            i += BATCH_SIZE
        ) {

            if (
                cancelRequested
            ) {

                throw new Error(
                    "Import cancelled. Completed batches remain safely imported."
                );
            }

            const batch =
                rows.slice(
                    i,
                    i + BATCH_SIZE
                );

            const {
                error
            } =
                await supabase
                    .from(
                        table
                    )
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
    // FINISH IMPORT JOB
    // =====================================================

    async function finishImportJob(
        jobId,
        userId,
        rows,
        entity
    ) {

        const jobResult =
            await supabase
                .from("import_jobs")
                .update(
                    {
                        status:
                            "Success",

                        successful_rows:
                            rows,

                        completed_at:
                            new Date()
                                .toISOString()
                    }
                )
                .eq(
                    "id",
                    jobId
                );

        if (
            jobResult.error
        ) {

            console.warn(
                "Import job update failed",
                jobResult.error
            );
        }

        const auditResult =
            await supabase
                .from("audit_logs")
                .insert(
                    {
                        user_id:
                            userId,

                        action:
                            "IMPORT",

                        entity:
                            entity,

                        metadata:
                            {
                                rows:
                                    rows,

                                source:
                                    "demo"
                            }
                    }
                );

        if (
            auditResult.error
        ) {

            console.warn(
                "Audit log write failed",
                auditResult.error
            );
        }

        activeImportJobId =
            null;
    }

    // =====================================================
    // DEMO MOBILE
    // =====================================================

    function generateDemoMobile(
        externalClientId
    ) {

        const digits =
            String(
                externalClientId
            )
                .replace(
                    /\D/g,
                    ""
                );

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
    // EXTRACT CITY
    // =====================================================

    function extractCity(
        address
    ) {

        if (!address)
            return null;

        const parts =
            String(
                address
            ).split(",");

        if (
            parts.length >= 2
        ) {

            return parts[
                parts.length - 2
            ].trim();
        }

        return null;
    }

    // =====================================================
    // NUMBER
    // =====================================================

    function toNumber(
        value
    ) {

        if (
            value === null ||
            value === undefined ||
            value === ""
        ) {

            return null;
        }

        const number =
            Number(
                String(
                    value
                )
                    .replace(
                        /,/g,
                        ""
                    )
                    .replace(
                        /₹/g,
                        ""
                    )
                    .trim()
            );

        return Number.isFinite(
            number
        )
            ? number
            : null;
    }

    // =====================================================
    // DATE
    // =====================================================

    function normalizeDate(
        value
    ) {

        if (!value)
            return null;

        const stringValue =
            String(
                value
            ).trim();

        if (
            /^\d{4}-\d{2}-\d{2}$/
                .test(
                    stringValue
                )
        ) {

            return stringValue;
        }

        const date =
            new Date(
                value
            );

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

    function formatNumber(
        value
    ) {

        const number =
            Number(
                value
            );

        if (
            !Number.isFinite(
                number
            )
        ) {

            return "0";
        }

        return number.toLocaleString(
            "en-IN",
            {
                maximumFractionDigits:
                    2
            }
        );
    }

    // =====================================================
    // ESCAPE HTML
    // =====================================================

    function escapeHTML(
        value
    ) {

        if (
            value === null ||
            value === undefined
        ) {

            return "";
        }

        return String(
            value
        )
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
    // SUCCESS UI
    // =====================================================

    function showImportSuccess(
        data
    ) {

        resultCard.style.display =
            "block";

        const cardCount =
            data.kind ===
            "investments"

                ? data.transactions

                : data.cards;

        const cardLabel =
            data.kind ===
            "investments"

                ? "Imported Investments"

                : data.kind ===
                  "leads"

                    ? "Demo Leads"

                    : "Cards";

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
                            ${
                                data.kind ===
                                "leads"

                                    ? "Demo Leads"

                                    : "New Demo Clients"
                            }
                        </span>

                    </div>

                    <div class="stat-card">

                        <strong>
                            ${cardCount.toLocaleString()}
                        </strong>

                        <span>
                            ${cardLabel}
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
    // ERROR UI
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

            if (
                importDataBtn.disabled
            ) {

                cancelRequested =
                    true;

                cancelImportBtn.disabled =
                    true;

                progressText.textContent =
                    "Cancelling after the current batch…";

                return;
            }

            importedRows =
                [];

            selectedFileObject =
                null;

            fileInput.value =
                "";

            selectedFile.textContent =
                "No file selected";

            resetInterface();
        }
    );
}

// =====================================================
// START
// =====================================================

init().catch(
    error => {

        console.error(
            "Import page initialization failed:",
            error
        );

    }
);
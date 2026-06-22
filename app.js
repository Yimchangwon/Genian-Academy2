// 화면 요소를 한 곳에서 관리하여 버튼 동작을 읽기 쉽게 구성합니다.
const rawInput = document.querySelector("#rawInput");
const apiKeyInput = document.querySelector("#apiKeyInput");
const saveApiKeyBtn = document.querySelector("#saveApiKeyBtn");
const deleteApiKeyBtn = document.querySelector("#deleteApiKeyBtn");
const apiKeyStatus = document.querySelector("#apiKeyStatus");
const loadSampleBtn = document.querySelector("#loadSampleBtn");
const localAnalyzeBtn = document.querySelector("#localAnalyzeBtn");
const aiAnalyzeBtn = document.querySelector("#aiAnalyzeBtn");
const resetBtn = document.querySelector("#resetBtn");
const copyJsonBtn = document.querySelector("#copyJsonBtn");
const analysisModeNotice = document.querySelector("#analysisModeNotice");
const totalCount = document.querySelector("#totalCount");
const criticalCount = document.querySelector("#criticalCount");
const highCount = document.querySelector("#highCount");
const riskScore = document.querySelector("#riskScore");
const riskStatus = document.querySelector("#riskStatus");
const resultTableBody = document.querySelector("#resultTableBody");
const riskChart = document.querySelector("#riskChart");
const categoryChart = document.querySelector("#categoryChart");
let riskChartInstance = null;
let categoryChartInstance = null;
let currentAnalysisResults = [];

const severityColors = {
  CRITICAL: "#EF4444",
  HIGH: "#F97316",
  MEDIUM: "#EAB308",
  LOW: "#22C55E"
};

const API_KEY_STORAGE_NAME = "securex_api_key";
const MODEL_NAME = "gpt-4o-mini";

// 브라우저가 로컬 txt 파일 읽기를 차단해도 버튼이 동작하도록 동일한 성격의 샘플을 함께 제공합니다.
const fallbackSampleText = `[2026-05-26 14:22:05] [ERROR] [SecureX-Auth] DB_CONNECTION_REFUSED - 직원 정보 DB 조회 실패
[2026-05-26 14:22:05] [ERROR] [SecureX-Core] AUTH_FAIL - 정책 차단 적용 및 Captive Portal 이동
VOC: 사내 개발자가 인증 실패로 네트워크 접속이 불가능하다고 문의했습니다.

[2026-05-26 15:04:20] [ERROR] [SecureX-Agent] AGENT_OFFLINE - 관리 콘솔에서 Agent 오프라인 감지
VOC: 일부 PC의 Agent 상태가 회색으로 표시되고 정책 반영이 지연됩니다.

[2026-05-26 15:31:09] [ERROR] [SecureX-Policy] POLICY_DELAY - 12개 엔드포인트에 정책 미적용
VOC: 부서 정책 변경 후 일부 단말에 정책이 적용되지 않았습니다.`;

// OpenAI API 연결 전까지 사용할 키워드 기반 기술 VOC 및 에러 로그 분류 기준입니다.
const classificationRules = {
  AUTH: {
    label: "인증/접근 제어",
    defaultAction: "인증 로그와 접근 제어 정책을 확인하세요.",
    codes: {
      AUTH_FAIL: { severity: "HIGH", summary: "인증 실패 발생", action: "인증 로그 확인" },
      CERT_EXPIRED: { severity: "HIGH", summary: "인증서 만료 발생", action: "인증서 갱신 상태 확인" },
      MFA_BYPASS: { severity: "CRITICAL", summary: "다중 인증 우회 의심", action: "MFA 정책과 계정 접근 이력 즉시 확인" },
      TOKEN_INVALID: { severity: "MEDIUM", summary: "유효하지 않은 토큰 감지", action: "토큰 발급 및 세션 만료 정책 확인" }
    }
  },
  ENDPOINT: {
    label: "단말/에이전트",
    defaultAction: "단말 상태와 에이전트 실행 상태를 확인하세요.",
    codes: {
      AGENT_OFFLINE: { severity: "HIGH", summary: "에이전트 오프라인 발생", action: "Agent 서비스와 단말 네트워크 상태 확인" },
      AGENT_CRASH: { severity: "HIGH", summary: "에이전트 비정상 종료 발생", action: "Agent 오류 로그와 재시작 이력 확인" },
      BSOD_REPORTED: { severity: "MEDIUM", summary: "단말 블루스크린 신고 발생", action: "단말 이벤트 로그와 최근 드라이버 변경 사항 확인" }
    }
  },
  POLICY: {
    label: "정책/설정",
    defaultAction: "정책 배포 상태와 설정 값을 확인하세요.",
    codes: {
      POLICY_DELAY: { severity: "HIGH", summary: "정책 반영 지연 발생", action: "정책 배포 큐와 그룹 매핑 정보 확인" },
      POLICY_VIOLATION: { severity: "HIGH", summary: "정책 위반 이벤트 발생", action: "위반 정책과 대상 단말 확인" },
      CONFIG_ERROR: { severity: "MEDIUM", summary: "설정 오류 발생", action: "최근 설정 변경 이력 확인" }
    }
  },
  NETWORK: {
    label: "네트워크/연결",
    defaultAction: "네트워크 연결 품질과 구간별 장애 여부를 확인하세요.",
    codes: {
      TIMEOUT: { severity: "MEDIUM", summary: "연결 시간 초과 발생", action: "대상 서버 응답 시간과 방화벽 정책 확인" },
      CONNECTION_RESET: { severity: "MEDIUM", summary: "연결 재설정 발생", action: "세션 종료 원인과 네트워크 장비 로그 확인" },
      DNS_FAIL: { severity: "MEDIUM", summary: "DNS 조회 실패 발생", action: "DNS 서버 상태와 도메인 설정 확인" },
      PACKET_LOSS: { severity: "LOW", summary: "패킷 손실 감지", action: "구간별 패킷 손실률과 회선 상태 확인" }
    }
  },
  WEB: {
    label: "웹/CWP/차단",
    defaultAction: "웹 접속 흐름과 차단 정책을 확인하세요.",
    codes: {
      CWP_REDIRECT_FAIL: { severity: "MEDIUM", summary: "CWP 리다이렉트 실패 발생", action: "CWP 페이지 접근 경로와 리다이렉트 설정 확인" },
      SSL_CERT_WARNING: { severity: "MEDIUM", summary: "SSL 인증서 경고 발생", action: "웹 인증서 체인과 만료일 확인" },
      WEB_BLOCK: { severity: "LOW", summary: "웹 차단 이벤트 발생", action: "차단 URL과 웹 필터 정책 확인" }
    }
  },
  EDR: {
    label: "위협 탐지/대응",
    defaultAction: "위협 탐지 내역과 대응 조치 상태를 확인하세요.",
    codes: {
      EDR_THREAT_DETECTED: { severity: "CRITICAL", summary: "EDR 위협 탐지 발생", action: "탐지 파일과 영향 단말 즉시 격리 검토" },
      PROCESS_TERMINATED: { severity: "HIGH", summary: "의심 프로세스 종료 발생", action: "종료된 프로세스와 실행 경로 확인" },
      FILE_DELETED: { severity: "HIGH", summary: "위험 파일 삭제 조치 발생", action: "삭제 파일 해시와 감염 경로 확인" }
    }
  },
  SYSTEM: {
    label: "시스템/서버",
    defaultAction: "서버 자원과 백엔드 서비스 상태를 확인하세요.",
    codes: {
      DB_CONNECTION_REFUSED: { severity: "CRITICAL", summary: "DB 연결 거부 발생", action: "DB 서비스 상태와 연결 정책 확인" },
      MEMORY_OVERFLOW: { severity: "CRITICAL", summary: "메모리 오버플로우 발생", action: "메모리 사용량과 서버 프로세스 상태 즉시 확인" }
    }
  }
};

const errorCodeIndex = buildErrorCodeIndex(classificationRules);

initializeApiKeyStatus();

async function loadSampleData() {
  try {
    // HTTP 서버로 실행하면 같은 폴더의 securex_voc_logs_sample.txt 원문을 우선 사용합니다.
    const response = await fetch("securex_voc_logs_sample.txt");

    if (!response.ok) {
      throw new Error("샘플 파일을 불러오지 못했습니다.");
    }

    rawInput.value = await response.text();
  } catch (error) {
    // index.html을 더블클릭으로 열면 file:// 보안 정책 때문에 fetch가 실패할 수 있어 내장 샘플로 대체합니다.
    rawInput.value = fallbackSampleText;
  }
}

function runLocalDemoAnalysis() {
  if (!rawInput.value.trim()) {
    setAnalysisNotice("RAW 데이터가 비어 있습니다. VOC 또는 에러 로그를 입력하거나 샘플 데이터를 불러와 주세요.", "warning");
    renderAnalysisResults([]);
    return;
  }

  const analysisResults = analyzeByKeyword(rawInput.value);

  setAnalysisNotice("API를 사용하지 않는 데모 분석입니다.", "warning");
  renderAnalysisResults(analysisResults);
}

async function runAiAnalysis() {
  const apiKey = localStorage.getItem(API_KEY_STORAGE_NAME);

  if (!apiKey) {
    setAnalysisNotice("API Key가 없어 AI 분석을 실행할 수 없습니다. OpenAI API Key를 저장한 뒤 다시 시도하세요.", "warning");
    return;
  }

  if (!rawInput.value.trim()) {
    setAnalysisNotice("RAW 데이터가 비어 있습니다. VOC 또는 에러 로그를 입력하거나 샘플 데이터를 불러와 주세요.", "warning");
    renderAnalysisResults([]);
    return;
  }

  setAnalysisNotice("AI 분석 중입니다...", "");
  aiAnalyzeBtn.disabled = true;
  aiAnalyzeBtn.textContent = "AI 분석 중";

  try {
    const analysisResults = await requestAiAnalysis(rawInput.value, apiKey);
    setAnalysisNotice("OpenAI API를 사용한 AI 분석 결과입니다.", "");
    renderAnalysisResults(analysisResults);
  } catch (error) {
    setAnalysisNotice(error.message, "warning");
  } finally {
    aiAnalyzeBtn.disabled = false;
    aiAnalyzeBtn.textContent = "AI 분석 실행";
  }
}

function resetDashboard() {
  rawInput.value = "";
  setAnalysisNotice("로컬 샘플 분석은 API를 사용하지 않는 데모 분석입니다.", "");
  totalCount.textContent = "0";
  criticalCount.textContent = "0";
  highCount.textContent = "0";
  riskScore.textContent = "0";
  updateRiskStatus(0);
  currentAnalysisResults = [];
  resultTableBody.innerHTML = `
    <tr class="empty-row">
      <td colspan="6">분석 결과가 없습니다.</td>
    </tr>
  `;
  destroyCharts();
}

function saveApiKey() {
  const apiKey = apiKeyInput.value.trim();

  if (!apiKey) {
    updateApiKeyStatus("저장할 API Key를 입력하세요.", "warning");
    return;
  }

  localStorage.setItem(API_KEY_STORAGE_NAME, apiKey);
  apiKeyInput.value = "";
  initializeApiKeyStatus();
}

function deleteApiKey() {
  localStorage.removeItem(API_KEY_STORAGE_NAME);
  apiKeyInput.value = "";
  initializeApiKeyStatus();
}

function initializeApiKeyStatus() {
  const hasApiKey = Boolean(localStorage.getItem(API_KEY_STORAGE_NAME));

  if (hasApiKey) {
    updateApiKeyStatus("저장된 API Key가 있습니다. AI 분석 실행이 가능합니다.", "saved");
    return;
  }

  updateApiKeyStatus("저장된 API Key가 없습니다.", "");
}

function updateApiKeyStatus(message, type) {
  apiKeyStatus.textContent = message;
  apiKeyStatus.className = `api-key-status ${type}`.trim();
}

function setAnalysisNotice(message, type) {
  analysisModeNotice.textContent = message;
  analysisModeNotice.className = `analysis-mode-notice ${type}`.trim();
}

function renderAnalysisResults(results) {
  currentAnalysisResults = sortResultsBySeverity(results);
  renderSummary(currentAnalysisResults);
  renderCharts(currentAnalysisResults);
  renderTable(currentAnalysisResults);
}

function renderSummary(results) {
  const severityCounts = getSeverityCounts(results);
  const totalItems = sumAffectedCount(results);
  const score = calculateRiskScore(severityCounts);

  totalCount.textContent = String(totalItems);
  criticalCount.textContent = String(severityCounts.CRITICAL);
  highCount.textContent = String(severityCounts.HIGH);
  riskScore.textContent = String(score);
  updateRiskStatus(score);
}

function renderTable(results) {
  if (!results.length) {
    resultTableBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="6">분석 결과가 없습니다.</td>
      </tr>
    `;
    return;
  }

  resultTableBody.innerHTML = results
    .map((item) => `
      <tr>
        <td>${item.id}</td>
        <td><span class="badge ${getRiskBadgeClass(item.severity)}">${item.severity}</span></td>
        <td>${item.category} / ${item.categoryLabel}</td>
        <td>${item.errorCode}</td>
        <td>${item.summary} (${item.affectedCount}건)</td>
        <td>${item.action}</td>
      </tr>
    `)
    .join("");
}

async function copyAnalysisJson() {
  if (!currentAnalysisResults.length) {
    setAnalysisNotice("분석 결과가 없습니다.", "warning");
    return;
  }

  const jsonText = JSON.stringify(currentAnalysisResults, null, 2);

  try {
    await navigator.clipboard.writeText(jsonText);
    setAnalysisNotice("분석 결과 JSON을 클립보드에 복사했습니다.", "");
  } catch (error) {
    const copied = copyJsonWithFallback(jsonText);
    setAnalysisNotice(
      copied ? "분석 결과 JSON을 클립보드에 복사했습니다." : "브라우저 보안 정책 때문에 JSON 복사에 실패했습니다.",
      copied ? "" : "warning"
    );
  }
}

function copyJsonWithFallback(jsonText) {
  const tempTextArea = document.createElement("textarea");
  tempTextArea.value = jsonText;
  tempTextArea.setAttribute("readonly", "");
  tempTextArea.style.position = "fixed";
  tempTextArea.style.opacity = "0";
  document.body.appendChild(tempTextArea);
  tempTextArea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(tempTextArea);
  return copied;
}

async function requestAiAnalysis(rawText, apiKey) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: MODEL_NAME,
      input: [
        {
          role: "system",
          content: "너는 SecureX 기술 VOC 및 에러 로그 분석가다. 설명 문장 없이 JSON 배열만 출력한다."
        },
        {
          role: "user",
          content: buildAiPrompt(rawText)
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(getApiErrorMessage(response.status));
  }

  const data = await response.json();
  const outputText = extractResponseText(data);
  const parsed = parseAiJsonArray(outputText);
  return normalizeAnalysisResults(parsed);
}

function buildAiPrompt(rawText) {
  return `
아래 분류 기준을 사용해서 SecureX 기술 VOC와 에러 로그를 분석해줘.
응답은 반드시 JSON 배열만 작성해줘.
마크다운, 설명 문장, 코드블록, 주석은 작성하지 마.

분류 기준:
${JSON.stringify(classificationRules, null, 2)}

분석 결과 형식:
[
  {
    "id": 1,
    "severity": "HIGH",
    "category": "AUTH",
    "categoryLabel": "인증/접근 제어",
    "errorCode": "AUTH_FAIL",
    "summary": "인증 실패 발생",
    "affectedCount": 1,
    "action": "인증 로그 확인",
    "rawText": "원본 로그 일부"
  }
]

RAW 데이터:
${rawText}
`;
}

function getApiErrorMessage(status) {
  if (status === 401) {
    return "API Key가 유효하지 않습니다.";
  }

  if (status === 429) {
    return "API 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.";
  }

  if (status >= 500) {
    return "OpenAI 서버 오류입니다. 잠시 후 다시 시도해 주세요.";
  }

  return "분석 중 문제가 발생했습니다. 입력값과 API Key를 확인해 주세요.";
}

function extractResponseText(data) {
  if (data.output_text) {
    return data.output_text;
  }

  const textItem = data.output
    ?.flatMap((item) => item.content || [])
    ?.find((content) => content.type === "output_text" || content.text);

  if (!textItem) {
    throw new Error("AI 응답에서 분석 결과를 찾지 못했습니다.");
  }

  return textItem.text;
}

function parseAiJsonArray(outputText) {
  const cleanedText = removeMarkdownCodeBlock(outputText);
  const jsonText = extractJsonArrayText(cleanedText);

  try {
    const parsed = JSON.parse(jsonText);

    if (!Array.isArray(parsed)) {
      throw new Error("AI 응답이 JSON 배열이 아닙니다.");
    }

    return parsed;
  } catch (error) {
    throw new Error("AI 응답을 표 형식으로 변환하지 못했습니다. 다시 시도해 주세요.");
  }
}

function removeMarkdownCodeBlock(text) {
  return text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
}

function extractJsonArrayText(text) {
  const startIndex = text.indexOf("[");
  const endIndex = text.lastIndexOf("]");

  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    return text;
  }

  return text.slice(startIndex, endIndex + 1);
}

function normalizeAnalysisResults(results) {
  return results.map((item, index) => {
    const fallbackRule = errorCodeIndex[item.errorCode] || {};
    const category = item.category || fallbackRule.category || "SYSTEM";

    return {
      id: index + 1,
      severity: item.severity || fallbackRule.severity || "LOW",
      category,
      categoryLabel: item.categoryLabel || classificationRules[category]?.label || category,
      errorCode: item.errorCode || "UNKNOWN",
      summary: item.summary || "AI 분석 요약 없음",
      affectedCount: Number(item.affectedCount) || 1,
      action: item.action || fallbackRule.action || "담당자가 원본 로그를 확인하세요.",
      rawText: item.rawText || ""
    };
  });
}

function sortResultsBySeverity(results) {
  const severityRank = {
    CRITICAL: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3
  };

  return [...results]
    .sort((a, b) => {
      const severityDiff = severityRank[a.severity] - severityRank[b.severity];

      if (severityDiff !== 0) {
        return severityDiff;
      }

      return b.affectedCount - a.affectedCount;
    })
    .map((item, index) => ({
      ...item,
      id: index + 1
    }));
}

function renderCharts(results) {
  destroyCharts();

  if (!results.length) {
    return;
  }

  const riskOrder = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
  const riskCounts = countByKey(results, "severity");
  const categoryCounts = countByKey(results, "category");
  const riskData = riskOrder
    .filter((risk) => riskCounts[risk])
    .map((risk) => ({
      label: risk,
      value: riskCounts[risk],
      color: getRiskColor(risk)
    }));
  const categoryData = Object.entries(categoryCounts).map(([label, value], index) => ({
    label: classificationRules[label]?.label || label,
    value,
    color: getCategoryColor(index)
  }));

  renderRiskDonutChart(riskData);
  renderCategoryBarChart(categoryData);
}

function analyzeByKeyword(rawText) {
  return Object.entries(errorCodeIndex)
    .map(([errorCode, rule]) => {
      const matches = rawText.match(new RegExp(`\\b${escapeRegExp(errorCode)}\\b`, "g")) || [];

      if (!matches.length) {
        return null;
      }

      return {
        errorCode,
        rule,
        affectedCount: matches.length,
        rawText: findRawTextSnippet(rawText, errorCode)
      };
    })
    .filter(Boolean)
    .map((item, index) => ({
      id: index + 1,
      severity: item.rule.severity,
      category: item.rule.category,
      categoryLabel: item.rule.categoryLabel,
      errorCode: item.errorCode,
      summary: item.rule.summary,
      affectedCount: item.affectedCount,
      action: item.rule.action,
      rawText: item.rawText
    }));
}

function buildErrorCodeIndex(rules) {
  return Object.entries(rules).reduce((index, [category, categoryRule]) => {
    Object.entries(categoryRule.codes).forEach(([errorCode, codeRule]) => {
      index[errorCode] = {
        category,
        categoryLabel: categoryRule.label,
        severity: codeRule.severity,
        summary: codeRule.summary,
        action: codeRule.action || categoryRule.defaultAction
      };
    });

    return index;
  }, {});
}

function findRawTextSnippet(rawText, errorCode) {
  const matchedLine = rawText
    .split(/\r?\n/)
    .find((line) => line.includes(errorCode));

  if (!matchedLine) {
    return "";
  }

  return matchedLine.length > 120 ? `${matchedLine.slice(0, 120)}...` : matchedLine;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countByKey(results, key) {
  return results.reduce((accumulator, item) => {
    const value = item[key];
    accumulator[value] = (accumulator[value] || 0) + item.affectedCount;
    return accumulator;
  }, {});
}

function sumAffectedCount(results) {
  return results.reduce((sum, item) => sum + item.affectedCount, 0);
}

function getSeverityCounts(results) {
  return results.reduce(
    (counts, item) => {
      counts[item.severity] += item.affectedCount;
      return counts;
    },
    {
      CRITICAL: 0,
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0
    }
  );
}

function calculateRiskScore(counts) {
  const rawScore =
    counts.CRITICAL * 10 +
    counts.HIGH * 5 +
    counts.MEDIUM * 2 +
    counts.LOW;

  return Math.min(100, Math.max(0, rawScore));
}

function updateRiskStatus(score) {
  const status = getRiskStatus(score);
  riskStatus.textContent = status.label;
  riskStatus.className = `risk-status ${status.className}`;
}

function getRiskStatus(score) {
  if (score >= 80) {
    return { label: "위험", className: "status-danger" };
  }

  if (score >= 50) {
    return { label: "경고", className: "status-warning" };
  }

  if (score >= 20) {
    return { label: "주의", className: "status-caution" };
  }

  return { label: "정상", className: "status-normal" };
}

function renderRiskDonutChart(chartData) {
  riskChartInstance = new Chart(riskChart, {
    type: "doughnut",
    data: {
      labels: chartData.map((item) => item.label),
      datasets: [
        {
          data: chartData.map((item) => item.value),
          backgroundColor: chartData.map((item) => item.color),
          borderColor: "#101824",
          borderWidth: 3,
          hoverOffset: 8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: getChartPluginOptions("위험도 분포")
    }
  });
}

function renderCategoryBarChart(chartData) {
  categoryChartInstance = new Chart(categoryChart, {
    type: "bar",
    data: {
      labels: chartData.map((item) => item.label),
      datasets: [
        {
          label: "발생 건수",
          data: chartData.map((item) => item.value),
          backgroundColor: chartData.map((item) => item.color),
          borderColor: chartData.map((item) => item.color),
          borderWidth: 1,
          borderRadius: 8,
          barThickness: 22
        }
      ]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            color: "#D6E3F4",
            precision: 0
          },
          grid: {
            color: "rgba(147, 164, 186, 0.18)"
          }
        },
        y: {
          ticks: {
            color: "#D6E3F4"
          },
          grid: {
            color: "rgba(147, 164, 186, 0.08)"
          }
        }
      },
      plugins: getChartPluginOptions("카테고리별 발생 현황")
    }
  });
}

function getChartPluginOptions(titleText) {
  return {
    legend: {
      labels: {
        color: "#E8F1FF",
        boxWidth: 14,
        boxHeight: 14,
        font: {
          family: "'Segoe UI', 'Malgun Gothic', sans-serif",
          size: 12,
          weight: "700"
        }
      }
    },
    title: {
      display: false,
      text: titleText,
      color: "#E8F1FF"
    },
    tooltip: {
      backgroundColor: "rgba(8, 16, 27, 0.95)",
      titleColor: "#E8F1FF",
      bodyColor: "#D6E3F4",
      borderColor: "rgba(45, 212, 191, 0.35)",
      borderWidth: 1
    }
  };
}

function destroyCharts() {
  if (riskChartInstance) {
    riskChartInstance.destroy();
    riskChartInstance = null;
  }

  if (categoryChartInstance) {
    categoryChartInstance.destroy();
    categoryChartInstance = null;
  }
}

function getRiskBadgeClass(risk) {
  if (risk === "CRITICAL") {
    return "badge-critical";
  }

  if (risk === "HIGH") {
    return "badge-high";
  }

  if (risk === "LOW") {
    return "badge-low";
  }

  return "badge-medium";
}

function getRiskColor(risk) {
  return severityColors[risk] || severityColors.LOW;
}

function getCategoryColor(index) {
  const colors = ["#2dd4bf", "#5aa7ff", "#ffb454", "#b18cff", "#78d982"];
  return colors[index % colors.length];
}

loadSampleBtn.addEventListener("click", loadSampleData);
saveApiKeyBtn.addEventListener("click", saveApiKey);
deleteApiKeyBtn.addEventListener("click", deleteApiKey);
localAnalyzeBtn.addEventListener("click", runLocalDemoAnalysis);
aiAnalyzeBtn.addEventListener("click", runAiAnalysis);
copyJsonBtn.addEventListener("click", copyAnalysisJson);
resetBtn.addEventListener("click", resetDashboard);

(() => {
  const categories = [
    '出差交通', '出差住宿费', '出差餐费', '出差-其他', '日常交通（驻地当地交通）', '*交际费', '日常餐费',
    '*内部费用', '外部参会费', '外部培训费', '行政类-办公用品', '日常打印费', '行政类-其他费用', '清洁费',
    '研发类零星采购', '研发零星采购', '通讯费', '信息技术服务费', '日常维修', '车辆费用（公司公务车）', '工会经费',
  ];
  const reimbursementItems = ['交通费', '住宿费', '餐饮费', '办公用品', '会议费', '其他'];
  const costCenters = [
    ['HK Office', 'G2009'], ['SEA', 'G2008'], ['Translational Medicine', 'R2007'], ['QA-GCP', 'G2007'], ['QA-GSP', 'G2006'], ['QA-GMP', 'G2005'], ['Finance - Tax', 'G3002'], ['North 5', 'S2015'], ['North 4', 'S2014'], ['North 3', 'S2013'],
    ['North 2', 'S2012'], ['North 1', 'S2011'], ['South 6', 'S2010'], ['South 5', 'S2009'], ['South 4', 'S2008'], ['South 3', 'S2007'], ['South 2', 'S2006'], ['South 1', 'S2005'], ['North Sales', 'S2003'], ['South Sales', 'S2004'],
    ['S&M Marketing', 'S2002'], ['S&M Office', 'S2001'], ['Medicinal Chemistry', 'R1006'], ['工会', 'G6000'], ['US Site', 'G7000'], ['Regulatory Affairs', 'R2005'], ['Quality Assurance', 'C2001'], ['RDT', 'R1002'], ['PR and Media Relation', 'G1004'], ['PV', 'R1004'],
    ['Supply Chain', 'S1003'], ['Commercial & Alliance', 'S1001'], ['PAB and Corporate Advisor', 'R1003'], ['Medical Science', 'R2003'], ['Medical Affairs', 'R2006'], ['Marketing Development', 'S1004'], ['Market Access', 'R1005'], ['IT', 'G1002'], ['Investor Relations (Local)', 'G1007'], ['Investor Relations', 'G5002'],
    ['Intellectual Property', 'G1003'], ['Internal Audit', 'G1013'], ['Hua Plant', 'G8000'], ['HR', 'G4000'], ['Government Affairs', 'G1005'], ['Finance', 'G3000'], ['Facility - HK', 'G1011'], ['Facility - WH', 'G1010'], ['Facility - BJ', 'G1009'], ['Facility - SH', 'G1008'],
    ['EHS', 'C1003'], ['Early Development', 'R1001'], ['Data Science', 'R2004'], ['Corporate Legal', 'G1006'], ['Regional Commercial', 'S1005'], ['Commercial Operation', 'S1002'], ['GTO', 'C3001'], ['PP R&D', 'C1001'], ['Clinical Science', 'R2002'], ['Clinical Operation', 'R2001'],
    ['US BD', 'G5001'], ['BODA', 'G1001'], ['Business Development', 'G1012'], ['Corporate Operation - HK', 'G2004'], ['Corporate Operation - WH', 'G2003'], ['Corporate Operation - BJ', 'G2002'], ['Corporate Operation - SH', 'G2001'],
  ].map(([name, code]) => ({ name, code }));
  const rowsElement = document.getElementById('expenseRows');
  const tableScroll = document.getElementById('tableScroll');
  const selectAll = document.getElementById('selectAll');
  const selected = new Set();
  let rows = [createRow()];
  let aiReviewResults = {};
  let activeCostCenterRowId = null;
  let costCenterPage = 1;
  let filteredCostCenters = [...costCenters];
  let toastTimer;

  function createRow(source = {}) {
    return {
      id: makeId(),
      invoiceNo: source.invoiceNo || '',
      expenseDate: source.expenseDate || '',
      projectCode: source.projectCode || '',
      expenseCategory: source.expenseCategory || '',
      reimbursementItem: source.reimbursementItem || '',
      costCenter: source.costCenter || '',
      costCenterCode: source.costCenterCode || '',
      description: source.description || '',
      relatedWorkflow: source.relatedWorkflow || '',
      grossAmount: source.grossAmount ?? '',
      reimbursedAmount: source.reimbursedAmount ?? '',
      attachments: source.attachments ? [...source.attachments] : [],
      invoiceAttachments: source.invoiceAttachments ? [...source.invoiceAttachments] : [],
    };
  }

  function makeId() {
    return window.crypto?.randomUUID ? window.crypto.randomUUID() : `row-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function options(values, selectedValue, placeholder) {
    return `<option value="" disabled ${selectedValue ? '' : 'selected'}>${placeholder}</option>${values.map((item) => `<option value="${escapeHTML(item)}" ${selectedValue === item ? 'selected' : ''}>${escapeHTML(item)}</option>`).join('')}`;
  }

  function uploadCell(row, field, label, isInvoice = false) {
    const id = `${field}-${row.id}`;
    const files = row[field];
    const fileText = files.length ? `${escapeHTML(files[0].name)}${files.length > 1 ? ` 等 ${files.length} 个文件` : ''}` : '';
    return `<div class="upload-cell">
      <label class="upload-button ${isInvoice ? 'invoice-upload' : ''}" for="${id}">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 11V3m-3 3 3-3 3 3M3 10v3h10v-3" /></svg>
        ${files.length ? '更换附件' : label}
      </label>
      <input class="file-input" id="${id}" type="file" required data-file-field="${field}" data-row-id="${row.id}" ${isInvoice ? 'accept="image/*,.pdf"' : 'multiple'} />
      <span class="file-names" title="${fileText}">${fileText}</span>
    </div>`;
  }

  function render() {
    rowsElement.innerHTML = rows.map((row, index) => `
      <tr data-row-id="${row.id}" class="${selected.has(row.id) ? 'selected' : ''}">
        <td class="check-cell"><input type="checkbox" data-select-row="${row.id}" aria-label="选择第 ${index + 1} 行" ${selected.has(row.id) ? 'checked' : ''} /></td>
        <td class="seq-number">${String(index + 1).padStart(2, '0')}</td>
        <td><input class="table-control" data-field="invoiceNo" required value="${escapeHTML(row.invoiceNo)}" placeholder="请输入发票号码" aria-label="发票号码" /></td>
        <td><input class="table-control" data-field="expenseDate" type="date" required value="${escapeHTML(row.expenseDate)}" aria-label="费用日期" /></td>
        <td><input class="table-control" data-field="projectCode" required value="${escapeHTML(row.projectCode)}" placeholder="项目编号" aria-label="项目编号" /></td>
        <td><select class="table-control" data-field="expenseCategory" required aria-label="费用科目">${options(categories, row.expenseCategory, '请选择科目')}</select></td>
        <td><select class="table-control" data-field="reimbursementItem" required aria-label="报销项目">${options(reimbursementItems, row.reimbursementItem, '请选择项目')}</select></td>
        <td><button class="table-control center-picker" type="button" data-open-cost-center="${row.id}" aria-required="true" aria-label="选择成本中心">${row.costCenter ? `${escapeHTML(row.costCenter)}${row.costCenterCode ? ` · ${escapeHTML(row.costCenterCode)}` : ''}` : '<span>请选择中心</span>'}<span class="picker-chevron">⌄</span></button></td>
        <td><input class="table-control" data-field="description" required value="${escapeHTML(row.description)}" placeholder="请说明费用用途" aria-label="费用说明" /></td>
        <td><input class="table-control" data-field="relatedWorkflow" required value="${escapeHTML(row.relatedWorkflow)}" placeholder="流程编号 / 名称" aria-label="关联流程" /></td>
        <td><div class="amount-wrap"><input class="table-control amount-control" data-field="grossAmount" type="number" min="0" step="0.01" required value="${escapeHTML(row.grossAmount)}" placeholder="0.00" aria-label="含税金额" /></div></td>
        <td><div class="amount-wrap"><input class="table-control amount-control" data-field="reimbursedAmount" type="number" min="0" step="0.01" required value="${escapeHTML(row.reimbursedAmount)}" placeholder="0.00" aria-label="实际报销金额" /></div></td>
        <td>${uploadCell(row, 'attachments', '上传附件')}</td>
        <td>${uploadCell(row, 'invoiceAttachments', '上传发票', true)}</td>
        <td>${renderReviewStatus(row.id, index)}</td>
      </tr>`).join('');

    selectAll.checked = rows.length > 0 && rows.every((row) => selected.has(row.id));
    selectAll.indeterminate = selected.size > 0 && selected.size < rows.length;
    document.getElementById('rowCount').textContent = String(rows.length);
    updateTotals();
  }

  function renderCostCenterOptions() {
    const pageSize = 10;
    const pageCount = Math.max(1, Math.ceil(filteredCostCenters.length / pageSize));
    costCenterPage = Math.min(Math.max(1, costCenterPage), pageCount);
    const start = (costCenterPage - 1) * pageSize;
    const pageItems = filteredCostCenters.slice(start, start + pageSize);
    document.getElementById('costCenterOptions').innerHTML = pageItems.length
      ? pageItems.map((center) => `<tr data-center-name="${escapeHTML(center.name)}" data-center-code="${escapeHTML(center.code)}"><td>${escapeHTML(center.name)}</td><td>${escapeHTML(center.code)}</td></tr>`).join('')
      : '<tr><td colspan="2" class="no-centers">没有匹配的成本中心</td></tr>';
    document.getElementById('costCenterCount').textContent = `共 ${filteredCostCenters.length} 条`;
    document.getElementById('costCenterPage').textContent = `第${costCenterPage}`;
    document.getElementById('costCenterPages').textContent = `${pageCount}页`;
    document.querySelectorAll('[data-page]').forEach((button) => {
      const action = button.dataset.page;
      button.disabled = (action === 'first' || action === 'prev') ? costCenterPage === 1 : costCenterPage === pageCount;
    });
  }

  function searchCostCenters() {
    const nameQuery = document.getElementById('costCenterSearch').value.trim().toLowerCase();
    const codeQuery = document.getElementById('costCenterCodeSearch').value.trim().toLowerCase();
    filteredCostCenters = costCenters.filter((center) => center.name.toLowerCase().includes(nameQuery) && center.code.toLowerCase().includes(codeQuery));
    costCenterPage = 1;
    renderCostCenterOptions();
  }

  function number(value) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function money(value) {
    return number(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function isRowEmpty(row) {
    return ![row.invoiceNo, row.expenseDate, row.projectCode, row.expenseCategory, row.reimbursementItem,
      row.costCenter, row.costCenterCode, row.description, row.relatedWorkflow, row.grossAmount, row.reimbursedAmount].some((value) => String(value ?? '').trim())
      && row.attachments.length === 0 && row.invoiceAttachments.length === 0;
  }

  function renderReviewStatus(rowId, index) {
    if (!Object.hasOwn(aiReviewResults, rowId)) return '<span class="review-pending">—</span>';
    const result = aiReviewResults[rowId];
    if (!hasReviewErrors(result)) return '<span class="row-review-status is-pass" title="AI审查通过"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.5 4 4 8-9"/></svg><span>通过</span></span>';
    return `<button class="row-review-status is-error" type="button" data-review-row="${rowId}" aria-label="查看第 ${index + 1} 行 AI 审查问题" title="查看 AI 审查问题"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="M10 6v4.5m0 3h.01"/></svg><span>查看</span></button>`;
  }

  function hasReviewErrors(result) {
    if (!result) return false;
    if (Array.isArray(result)) return result.length > 0;
    if (typeof result === 'string') return /error|failed|reject|不通过|异常|错误/i.test(result);
    if (result.hasError === true || result.isError === true || result.passed === false || result.success === false) return true;
    const status = String(result.status ?? result.conclusion ?? '').toLowerCase();
    if (/error|failed|reject|不通过|异常|错误/.test(status)) return true;
    if (/pass|success|通过|正常/.test(status)) return false;
    return ['errors', 'issues', 'problems', 'violations'].some((key) => Array.isArray(result[key]) && result[key].length > 0);
  }

  function updateTotals() {
    const gross = rows.reduce((sum, row) => sum + number(row.grossAmount), 0);
    const reimbursed = rows.reduce((sum, row) => sum + number(row.reimbursedAmount), 0);
    const attachments = rows.reduce((sum, row) => sum + row.attachments.length + row.invoiceAttachments.length, 0);
    document.getElementById('totalGross').textContent = money(gross);
    document.getElementById('totalReimbursement').textContent = money(reimbursed);
    document.getElementById('attachmentCount').textContent = `${attachments} 个附件`;
  }

  function collectPayload() {
    return {
      currency: 'CNY',
      items: rows.filter((row) => !isRowEmpty(row)).map((row, index) => ({
        id: row.id,
        sequence: index + 1,
        invoiceNo: row.invoiceNo.trim(),
        expenseDate: row.expenseDate || null,
        projectCode: row.projectCode.trim(),
        expenseCategory: row.expenseCategory,
        reimbursementItem: row.reimbursementItem,
        costCenter: row.costCenter,
        costCenterCode: row.costCenterCode,
        description: row.description.trim(),
        relatedWorkflow: row.relatedWorkflow.trim(),
        grossAmount: number(row.grossAmount),
        reimbursedAmount: number(row.reimbursedAmount),
        attachments: row.attachments.map(filePayload),
        invoiceAttachments: row.invoiceAttachments.map(filePayload),
      })),
      totals: {
        grossAmount: Number(rows.reduce((sum, row) => sum + number(row.grossAmount), 0).toFixed(2)),
        reimbursedAmount: Number(rows.reduce((sum, row) => sum + number(row.reimbursedAmount), 0).toFixed(2)),
      },
    };
  }

  function filePayload(file) {
    return { name: file.name, size: file.size, type: file.type, file };
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2600);
  }

  function addRow(source) {
    const row = createRow(source);
    rows.push(row);
    render();
    tableScroll.scrollTo({ left: 0, behavior: 'smooth' });
    const input = rowsElement.querySelector(`tr[data-row-id="${row.id}"] [data-field="invoiceNo"]`);
    input?.focus();
  }

  function copySelected() {
    const sourceRows = rows.filter((row) => selected.has(row.id));
    if (!sourceRows.length) {
      showToast('请先勾选要复制的明细行');
      return;
    }
    const copies = sourceRows.map((row) => createRow({ ...row, attachments: [], invoiceAttachments: [] }));
    rows.push(...copies);
    selected.clear();
    render();
    showToast(`已复制 ${copies.length} 条明细`);
  }

  function removeSelected() {
    if (!selected.size) {
      showToast('请先勾选要删除的明细行');
      return;
    }
    const count = selected.size;
    rows = rows.filter((row) => !selected.has(row.id));
    selected.clear();
    if (!rows.length) rows.push(createRow());
    render();
    showToast(`已删除 ${count} 条明细`);
  }

  rowsElement.addEventListener('input', (event) => {
    const field = event.target.dataset.field;
    const rowElement = event.target.closest('[data-row-id]');
    if (!field || !rowElement) return;
    const row = rows.find((item) => item.id === rowElement.dataset.rowId);
    if (!row) return;
    row[field] = event.target.value;
    if (field === 'grossAmount' || field === 'reimbursedAmount') updateTotals();
    else updateTotals();
  });

  rowsElement.addEventListener('change', (event) => {
    const target = event.target;
    const rowElement = target.closest('[data-row-id]');
    if (target.matches('[data-select-row]')) {
      const id = target.dataset.selectRow;
      if (target.checked) selected.add(id);
      else selected.delete(id);
      render();
      return;
    }
    if (target.matches('[data-file-field]')) {
      const row = rows.find((item) => item.id === target.dataset.rowId);
      if (!row) return;
      const field = target.dataset.fileField;
      row[field] = [...target.files];
      const cell = target.closest('.upload-cell');
      const label = cell.querySelector('.upload-button');
      const names = cell.querySelector('.file-names');
      label.lastChild.textContent = row[field].length ? '更换附件' : (field === 'attachments' ? '上传附件' : '上传发票');
      names.textContent = row[field].length ? `${row[field][0].name}${row[field].length > 1 ? ` 等 ${row[field].length} 个文件` : ''}` : '';
      names.title = names.textContent;
      updateTotals();
      return;
    }
    const field = target.dataset.field;
    if (field && rowElement) {
      const row = rows.find((item) => item.id === rowElement.dataset.rowId);
      if (row) {
        row[field] = target.value;
        updateTotals();
      }
    }
  });

  rowsElement.addEventListener('click', (event) => {
    const costCenterButton = event.target.closest('[data-open-cost-center]');
    if (costCenterButton) {
      activeCostCenterRowId = costCenterButton.dataset.openCostCenter;
      document.getElementById('costCenterSearch').value = '';
      document.getElementById('costCenterCodeSearch').value = '';
      document.getElementById('costCenterCodeSearch').hidden = true;
      filteredCostCenters = [...costCenters];
      costCenterPage = 1;
      renderCostCenterOptions();
      document.getElementById('costCenterDialog').showModal();
      return;
    }
    const reviewButton = event.target.closest('[data-review-row]');
    if (reviewButton) {
      const result = aiReviewResults[reviewButton.dataset.reviewRow];
      document.getElementById('rowReviewContent').textContent = result == null
        ? '该明细暂无审查结果，请重新运行 AI 审查或联系管理员检查接口返回。'
        : typeof result === 'string' ? result : JSON.stringify(result, null, 2);
      document.getElementById('rowReviewDialog').showModal();
      return;
    }
    const removeButton = event.target.closest('[data-remove-row]');
    if (!removeButton) return;
    const id = removeButton.dataset.removeRow;
    rows = rows.filter((row) => row.id !== id);
    selected.delete(id);
    if (!rows.length) rows.push(createRow());
    render();
  });

  selectAll.addEventListener('change', () => {
    if (selectAll.checked) rows.forEach((row) => selected.add(row.id));
    else selected.clear();
    render();
  });

  document.getElementById('addRow').addEventListener('click', () => addRow());
  document.getElementById('duplicateRow').addEventListener('click', copySelected);
  document.getElementById('removeRow').addEventListener('click', removeSelected);

  document.getElementById('scanInvoice').addEventListener('click', () => {
    const ids = selected.size ? [...selected] : [rows[rows.length - 1]?.id].filter(Boolean);
    window.dispatchEvent(new CustomEvent('reimbursement:scanInvoice', { detail: { rowIds: ids } }));
    showToast('发票扫描功能待接入');
  });

  document.getElementById('saveDraft').addEventListener('click', () => {
    const payload = collectPayload();
    window.dispatchEvent(new CustomEvent('reimbursement:save', { detail: payload }));
    showToast('草稿数据已准备好，等待保存接口接入');
  });

  document.getElementById('submitDraft').addEventListener('click', () => {
    const payload = collectPayload();
    window.dispatchEvent(new CustomEvent('reimbursement:submit', { detail: payload }));
    showToast('报销数据已准备好，等待审批接口接入');
  });

  document.getElementById('aiReview').addEventListener('click', async () => {
    const button = document.getElementById('aiReview');
    const buttonLabel = button.querySelector('.ai-button-label');
    const reviewRows = rows.filter((row) => !isRowEmpty(row));
    if (!reviewRows.length) {
      showToast('请先填写报销明细');
      return;
    }
    const event = new CustomEvent('reimbursement:aiReview', {
      detail: collectPayload(),
      cancelable: true,
    });
    event.respondWith = (promise) => { event.response = Promise.resolve(promise); };
    button.disabled = true;
    buttonLabel.textContent = '审查中…';
    aiReviewResults = {};
    render();
    button.disabled = true;
    buttonLabel.textContent = '审查中…';
    window.dispatchEvent(event);
    if (!event.response) {
      button.disabled = false;
      buttonLabel.textContent = 'AI审查';
      showToast('AI 审查 API 尚未连接');
      return;
    }
    try {
      const result = await event.response;
      const resultItems = Array.isArray(result) ? result : (result?.items ?? result?.results ?? result?.data?.items ?? result?.data?.results);
      if (Array.isArray(resultItems)) {
        resultItems.forEach((item, index) => {
          const id = item.rowId ?? item.detailId ?? item.id ?? reviewRows[index]?.id;
          if (id) aiReviewResults[id] = item.result ?? item;
        });
      }
      render();
      const failures = Object.values(aiReviewResults).filter(hasReviewErrors).length;
      showToast(failures ? `AI 审查完成，${failures} 条明细发现问题` : `AI 审查完成，${Object.keys(aiReviewResults).length} 条明细均通过`);
    } catch (error) {
      showToast(error?.message || 'AI 审查服务调用失败');
    } finally {
      button.disabled = false;
      buttonLabel.textContent = 'AI审查';
    }
  });

  const helpDialog = document.getElementById('helpDialog');
  document.getElementById('helpLink').addEventListener('click', (event) => {
    event.preventDefault();
    helpDialog.showModal();
  });
  document.getElementById('closeHelp').addEventListener('click', () => helpDialog.close());
  document.getElementById('closeRowReview').addEventListener('click', () => document.getElementById('rowReviewDialog').close());
  const costCenterDialog = document.getElementById('costCenterDialog');
  document.getElementById('closeCostCenter').addEventListener('click', () => costCenterDialog.close());
  document.getElementById('cancelCostCenter').addEventListener('click', () => costCenterDialog.close());
  document.getElementById('costCenterSearchForm').addEventListener('submit', (event) => {
    event.preventDefault();
    searchCostCenters();
  });
  document.getElementById('toggleAdvancedSearch').addEventListener('click', () => {
    const codeSearch = document.getElementById('costCenterCodeSearch');
    codeSearch.hidden = !codeSearch.hidden;
    if (!codeSearch.hidden) codeSearch.focus();
  });
  document.getElementById('costCenterOptions').addEventListener('click', (event) => {
    const option = event.target.closest('[data-center-code]');
    if (!option || !activeCostCenterRowId) return;
    const row = rows.find((item) => item.id === activeCostCenterRowId);
    if (row) {
      row.costCenter = option.dataset.centerName;
      row.costCenterCode = option.dataset.centerCode;
      aiReviewResults = {};
      render();
    }
    costCenterDialog.close();
  });
  document.getElementById('clearCostCenter').addEventListener('click', () => {
    const row = rows.find((item) => item.id === activeCostCenterRowId);
    if (row) {
      row.costCenter = '';
      row.costCenterCode = '';
      aiReviewResults = {};
      render();
    }
    costCenterDialog.close();
  });
  document.querySelector('.picker-pagination').addEventListener('click', (event) => {
    const action = event.target.closest('[data-page]')?.dataset.page;
    if (!action) return;
    const max = Math.max(1, Math.ceil(filteredCostCenters.length / 10));
    if (action === 'first') costCenterPage = 1;
    if (action === 'prev') costCenterPage -= 1;
    if (action === 'next') costCenterPage += 1;
    if (action === 'last') costCenterPage = max;
    renderCostCenterOptions();
  });
  document.querySelectorAll('[data-tip]').forEach((button) => {
    button.addEventListener('click', () => showToast(button.dataset.tip));
  });

  window.reimbursementPage = {
    getPayload: collectPayload,
    getRows: () => rows.map((row) => ({ ...row })),
  };
  render();
})();


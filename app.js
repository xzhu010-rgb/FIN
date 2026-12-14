(() => {
  const categories = ['差旅费', '办公费', '业务招待费', '会议费', '交通费', '培训费', '其他'];
  const reimbursementItems = ['交通费', '住宿费', '餐饮费', '办公用品', '会议费', '其他'];
  const costCenters = ['管理中心', '研发中心', '销售中心', '市场中心', '运营中心', '其他'];
  const rowsElement = document.getElementById('expenseRows');
  const tableScroll = document.getElementById('tableScroll');
  const selectAll = document.getElementById('selectAll');
  const selected = new Set();
  let rows = [createRow()];
  let aiReviewResults = {};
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
        <td><select class="table-control" data-field="costCenter" required aria-label="成本中心">${options(costCenters, row.costCenter, '请选择中心')}</select></td>
        <td><input class="table-control" data-field="description" required value="${escapeHTML(row.description)}" placeholder="请说明费用用途" aria-label="费用说明" /></td>
        <td><input class="table-control" data-field="relatedWorkflow" required value="${escapeHTML(row.relatedWorkflow)}" placeholder="流程编号 / 名称" aria-label="关联流程" /></td>
        <td><div class="amount-wrap"><input class="table-control amount-control" data-field="grossAmount" type="number" min="0" step="0.01" required value="${escapeHTML(row.grossAmount)}" placeholder="0.00" aria-label="含税金额" /></div></td>
        <td><div class="amount-wrap"><input class="table-control amount-control" data-field="reimbursedAmount" type="number" min="0" step="0.01" required value="${escapeHTML(row.reimbursedAmount)}" placeholder="0.00" aria-label="实际报销金额" /></div></td>
        <td>${uploadCell(row, 'attachments', '上传附件')}</td>
        <td>${uploadCell(row, 'invoiceAttachments', '上传发票', true)}</td>
        <td><button class="row-review" type="button" data-review-row="${row.id}" aria-label="查看第 ${index + 1} 行 AI 审查结果" title="查看 AI 审查结果" ${Object.hasOwn(aiReviewResults, row.id) ? '' : 'disabled'}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 10s2.7-5 7.5-5 7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5Z"/><circle cx="10" cy="10" r="2.2"/></svg><span>查看</span></button></td>
      </tr>`).join('');

    selectAll.checked = rows.length > 0 && rows.every((row) => selected.has(row.id));
    selectAll.indeterminate = selected.size > 0 && selected.size < rows.length;
    document.getElementById('rowCount').textContent = String(rows.length);
    updateTotals();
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
      row.costCenter, row.description, row.relatedWorkflow, row.grossAmount, row.reimbursedAmount].some((value) => String(value ?? '').trim())
      && row.attachments.length === 0 && row.invoiceAttachments.length === 0;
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
      const resultItems = Array.isArray(result) ? result : result?.items;
      if (Array.isArray(resultItems)) {
        resultItems.forEach((item, index) => {
          const id = item.rowId ?? item.id ?? reviewRows[index]?.id;
          if (id) aiReviewResults[id] = item.result ?? item;
        });
      }
      render();
      showToast(`AI 审查完成，已收到 ${Object.keys(aiReviewResults).length} 条明细结果`);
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
  document.querySelectorAll('[data-tip]').forEach((button) => {
    button.addEventListener('click', () => showToast(button.dataset.tip));
  });

  window.reimbursementPage = {
    getPayload: collectPayload,
    getRows: () => rows.map((row) => ({ ...row })),
  };
  render();
})();


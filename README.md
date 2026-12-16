# 费用报销前端

纯 HTML / CSS / JavaScript 的静态页面原型，无构建步骤。直接打开 `index.html` 即可预览。

## 页面字段

| 页面字段 | Payload 字段 | 说明 |
| --- | --- | --- |
| 发票号码 | `invoiceNo` | 发票代码或号码 |
| 费用日期 | `expenseDate` | `YYYY-MM-DD` |
| 项目编号 | `projectCode` | 可选 |
| 费用科目 | `expenseCategory` | 出差交通、出差住宿费、出差餐费、出差-其他、日常交通（驻地当地交通）、*交际费、日常餐费、*内部费用、外部参会费、外部培训费、行政类-办公用品、日常打印费、行政类-其他费用、清洁费、研发类零星采购、研发零星采购、通讯费、信息技术服务费、日常维修、车辆费用（公司公务车）、工会经费 |
| 报销项目 | `reimbursementItem` | 下拉选项，枚举值待后端确认 |
| 成本中心 | `costCenter`、`costCenterCode` | 67 项名称与编码；名称搜索、编码高级搜索、分页选择 |
| 费用说明 | `description` | 文本 |
| 关联流程 | `relatedWorkflow` | 流程编号或名称 |
| 含税金额 | `grossAmount` | 数字，人民币元 |
| 实际报销金额 | `reimbursedAmount` | 数字，人民币元 |
| 附件上传 | `attachments` | 普通凭证文件 |
| 发票附件 | `invoiceAttachments` | 发票图片或 PDF |

## API 接入点

页面暂不发起网络请求。保存、提交和发票扫描按钮会派发浏览器事件，工程师可在 API 服务就绪后绑定处理函数：

```js
window.addEventListener('reimbursement:save', async ({ detail }) => {
  // await api.saveDraft(detail)
});

window.addEventListener('reimbursement:submit', async ({ detail }) => {
  // await api.submit(detail)
});

window.addEventListener('reimbursement:scanInvoice', async ({ detail }) => {
  // detail.rowIds 是待识别的明细行 ID
});

window.addEventListener('reimbursement:aiReview', (event) => {
  event.respondWith(api.reviewExpenses(event.detail));
});
```

AI 审查按钮触发 `reimbursement:aiReview`，`event.detail` 是当前报销 Payload。监听器通过 `event.respondWith(Promise)` 返回 API 结果。接入端应返回 `{ items: [{ rowId, result }] }` 或按请求明细顺序排列的数组；页面按 `rowId` / `id` 匹配，未提供 ID 时按数组顺序匹配。请求完成后，每一行末尾的“查看”按钮会启用并展示该行对应结果。API 请求失败时页面显示错误提示，结果按钮保持禁用。

也可从页面任意位置调用 `window.reimbursementPage.getPayload()` 取得当前数据。Payload 结构如下：

```js
{
  currency: 'CNY',
  items: [{
    id, sequence, invoiceNo, expenseDate, projectCode,
    expenseCategory, reimbursementItem, costCenter, description,
    relatedWorkflow, grossAmount, reimbursedAmount,
    attachments: [{ name, size, type, file }],
    invoiceAttachments: [{ name, size, type, file }]
  }],
  totals: { grossAmount, reimbursedAmount }
}
```

附件对象包含原生 `File`。接入上传接口时可用 `FormData` 上传文件，并将后端返回的附件 ID 回填到报销明细。下拉枚举、必填和金额校验规则应以最终 API 契约为准。


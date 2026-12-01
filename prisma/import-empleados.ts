import "dotenv/config"
import { PrismaClient } from "../src/generated/prisma/client"
import { PrismaNeon } from "@prisma/adapter-neon"
import { neonConfig } from "@neondatabase/serverless"
import ExcelJS from "exceljs"
import ws from "ws"

neonConfig.webSocketConstructor = ws
const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

function norm(s: string): string {
  return (s || "").replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim()
}

function titlecase(s: string): string {
  return norm(s)
    .toLocaleLowerCase("es")
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ")
}

async function main() {
  const file = process.argv[2] || "Listado empleados - evaluacion anual.xlsx"
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(file)
  const ws2 = wb.worksheets[0]

  const rows: { nombreCompleto: string; email: string | null }[] = []
  ws2.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return // header
    const nameRaw = norm(row.getCell(1).text || "")
    const emailRaw = norm(row.getCell(2).text || "").toLowerCase()
    if (!nameRaw) return
    const nombreCompleto = titlecase(nameRaw)
    const email = !emailRaw || emailRaw === "n/a" ? null : emailRaw
    rows.push({ nombreCompleto, email })
  })

  console.log(`Filas detectadas: ${rows.length}`)
  let created = 0
  let updated = 0
  for (const r of rows) {
    const existing = await prisma.empleadoLista.findUnique({ where: { nombreCompleto: r.nombreCompleto } })
    if (existing) {
      await prisma.empleadoLista.update({ where: { nombreCompleto: r.nombreCompleto }, data: { email: r.email } })
      updated++
    } else {
      await prisma.empleadoLista.create({ data: r })
      created++
    }
  }
  console.log(`Creados: ${created}  Actualizados: ${updated}`)
  const sinCorreo = rows.filter((r) => !r.email).map((r) => r.nombreCompleto)
  console.log(`Sin correo (quedan sin vincular): ${sinCorreo.join(", ") || "ninguno"}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())

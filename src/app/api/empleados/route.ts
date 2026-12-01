import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json([])
  }
  try {
    const empleados = await prisma.empleadoLista.findMany({
      select: { nombreCompleto: true },
      orderBy: { nombreCompleto: "asc" },
    })
    return NextResponse.json(empleados.map((e) => e.nombreCompleto))
  } catch (error) {
    console.error("empleados GET error", error)
    return NextResponse.json({ error: "Error al cargar empleados" }, { status: 500 })
  }
}

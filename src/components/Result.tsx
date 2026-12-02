import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CEILINGS } from "@/lib/anexos";
import { brl, brlReais, comma, pct, PORTAL_URL } from "@/lib/format";
import { monthsBefore, RATE_TOLERANCE, type MonthValue, type PgdasResult } from "@/lib/pgdas";
import { resolveRates } from "@/lib/rates";

const ORDINAL = ["1ª", "2ª", "3ª", "4ª", "5ª", "6ª"];

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[2rem_1fr] gap-x-3 gap-y-2">
      <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {n}
      </span>
      <h3 className="self-center font-semibold">{title}</h3>
      <div className="col-start-2 space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

/** A division written out: "numerador ÷ denominador = resultado". */
function Formula({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-[13px] text-foreground">{children}</div>
  );
}

function Rate({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight">{value}</p>
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

/** Twelve months and their sum, four to a row. */
function Months({ months, total, label }: { months: MonthValue[]; total: number; label: string }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <div className="grid min-w-md grid-cols-4 text-[13px]">
        {months.map((item) => (
          <div key={item.month} className="flex justify-between gap-2 border-b px-3 py-1.5 tabular-nums">
            <span className="text-muted-foreground">{item.month}</span>
            <span className="text-foreground">{brl(item.value)}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between bg-muted/50 px-3 py-1.5 text-sm font-medium text-foreground tabular-nums">
        <span>{label}</span>
        <span>{brl(total)}</span>
      </div>
    </div>
  );
}

export function Result({ result }: { result: PgdasResult }) {
  const ref = result.reference;
  const withheld = result.activities.filter((activity) => activity.withheld);
  const allDas = result.activities.reduce((sum, activity) => sum + activity.total, 0);
  const allIss = result.activities.reduce((sum, activity) => sum + activity.iss, 0);
  const year = Number(result.period.slice(3));

  const rates = resolveRates(result);
  const { check, base, next } = rates;
  /** The figures that go on the note, rounded as the NFSe asks. */
  const total = Number(rates.total.toFixed(2));
  const iss = rates.iss === null ? null : Number(rates.iss.toFixed(2));
  const twelve = result.previousRevenue.filter((item) => monthsBefore(result.period, 12).includes(item.month));
  const nextTotal = next?.check ? Number(next.check.total.toFixed(2)) : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Alíquotas para as notas a partir de {result.from}</CardTitle>
          <CardDescription>
            {result.companyName && <>{result.companyName} · </>}CNPJ básico {result.companyCnpj} · Extrato do período de
            apuração {result.period}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Rate
            label="Alíquota efetiva do Simples Nacional"
            value={pct(total)}
            hint={
              result.issOutside
                ? "Tudo o que o DAS cobra, sem o ISS (que está fora do DAS)."
                : "Tudo o que o DAS cobra: tributos federais, CPP e ISS."
            }
          />
          {iss !== null ? (
            <Rate
              label="Parcela do ISS dentro do Simples"
              value={pct(iss)}
              hint="A alíquota de ISS a informar na nota quando o tomador retém o ISS."
            />
          ) : (
            <Rate
              label="Parcela do ISS dentro do Simples"
              value="—"
              hint="A empresa está impedida de recolher o ISS no DAS: o ISS é pago ao município pela alíquota dele."
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Como chegamos a esses números</CardTitle>
          <CardDescription>
            {rates.source === "lei"
              ? "Pela regra da LC 123/2006: a receita dos 12 meses anteriores define a faixa e a alíquota. O DAS do extrato confirma a conta."
              : "Pelo que o DAS efetivamente cobrou, lido no próprio extrato. Nada foi estimado."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <Step n={1} title="O período e o mês em que as alíquotas valem">
            <p>
              O extrato é do período de apuração <strong>{result.period}</strong>. Quando o tomador retém o ISS, a nota
              deve informar a alíquota efetiva de ISS a que a empresa estava sujeita <strong>no mês anterior ao da
              prestação</strong> (LC 123/2006, art. 21, §4º, I), e a alíquota do Simples segue o mesmo mês. Por isso estas
              alíquotas valem para os serviços prestados a partir de <strong>{result.from}</strong>, até sair o extrato do
              mês seguinte.
            </p>
          </Step>

          <Step n={2} title="A receita dos 12 meses anteriores (RBT12)">
            <p>
              A alíquota do Simples não depende do DAS pago nem da alíquota dos meses anteriores. Ela depende só da{" "}
              <strong>receita bruta acumulada nos doze meses anteriores ao período de apuração</strong>, a RBT12 (LC
              123/2006, art. 18, §1º).
              {result.rbt12p !== null
                ? " Como a empresa está no primeiro ano de atividade, o extrato usa a RBT12 proporcionalizada (RBT12p), que leva a receita dos meses de atividade a 12 meses (art. 18, §2º)."
                : twelve.length === 12 && ` Para ${result.period}, são os meses de ${twelve[0].month} a ${twelve[11].month}:`}
            </p>
            {result.rbt12p === null && result.rbt12FromMonths !== null && (
              <Months months={twelve} total={result.rbt12FromMonths} label="RBT12 (soma dos 12 meses)" />
            )}
            {base !== null &&
              (result.rbt12p === null && result.rbt12FromMonths !== null ? (
                result.rbt12FromMonths === result.rbt12 ? (
                  <p className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    <span>
                      Conferido: a soma dos meses é igual à RBT12 informada no extrato, <strong>{brl(base)}</strong>.
                    </span>
                  </p>
                ) : (
                  <p className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      A soma dos meses ({brl(result.rbt12FromMonths)}) é diferente da RBT12 informada no extrato (
                      {brl(base)}). Vale a do extrato, que foi a usada no cálculo do DAS.
                    </span>
                  </p>
                )
              ) : (
                <p>
                  O extrato informa {result.rbt12p !== null ? "RBT12p" : "RBT12"} de <strong>{brl(base)}</strong>.
                </p>
              ))}
          </Step>

          <Step n={3} title="A faixa e a alíquota pela tabela da LC 123/2006">
            {check && rates.anexo ? (
              <>
                <ul className="list-disc space-y-1 pl-5">
                  {result.payroll12 !== null && (
                    <li>
                      Folha de salários dos 12 meses (FS12): <strong>{brl(result.payroll12)}</strong>
                    </li>
                  )}
                  {(result.fatorR || rates.fatorR !== null) && (
                    <li>
                      Fator r = FS12 ÷ RBT12 = <strong>{result.fatorR ?? comma(rates.fatorR!.toFixed(2))}</strong>,{" "}
                      {rates.anexo === "III"
                        ? "28 % ou mais: a atividade é tributada pelo Anexo III"
                        : "abaixo de 28 %: a atividade é tributada pelo Anexo V"}
                    </li>
                  )}
                  <li>
                    RBT12 até {brlReais(CEILINGS[check.faixa - 1])}: <strong>{ORDINAL[check.faixa - 1]} faixa</strong>{" "}
                    do Anexo {check.anexo}, alíquota nominal de <strong>{pct(check.nominal)}</strong> e parcela a deduzir
                    de <strong>{brlReais(check.deduction)}</strong>
                    {year >= 2027 && " (tabelas alteradas pela LC 214/2025, que valem a partir de 2027)"}
                  </li>
                </ul>
                <p>A alíquota efetiva é (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12 (art. 18, §1º-A):</p>
                <Formula>
                  ({brl(base!)} × {pct(check.nominal)} − {brlReais(check.deduction)}) ÷ {brl(base!)} ={" "}
                  {pct(check.effective, 4)}
                </Formula>
                {check.faixa > 1 && (
                  <p>
                    Da 2ª faixa em diante, a parcela a deduzir faz a alíquota efetiva subir aos poucos conforme a RBT12
                    cresce, e cair quando ela diminui. É por isso que a alíquota pode mudar um pouco todo mês.
                  </p>
                )}
                {check.issShare !== null ? (
                  <>
                    <p>
                      Nessa faixa, o ISS é <strong>{pct(check.issShare)}</strong> da alíquota efetiva
                      {check.cap !== null && <>, limitado a {pct(check.cap)}</>}:
                    </p>
                    <Formula>
                      ISS: {pct(check.effective, 4)} × {pct(check.issShare)} = {pct(check.issRaw, 4)}
                      {check.capped && <> → limitado a {pct(check.cap!)}</>}
                    </Formula>
                    {check.outside && (
                      <p>
                        Como o ISS está fora do DAS, a alíquota do Simples fica sem essa parcela:{" "}
                        {pct(check.effective, 4)} − {pct(Math.min(check.issRaw, check.cap ?? Infinity), 4)} ={" "}
                        {pct(check.total, 4)}.
                      </p>
                    )}
                  </>
                ) : (
                  <p>Nessa faixa não há parcela de ISS no DAS: o ISS é pago diretamente ao município.</p>
                )}
              </>
            ) : (
              <p>
                {rates.anexo === null && result.anexo
                  ? `O extrato indica o Anexo ${result.anexo}. A conta pela tabela só é feita aqui para os Anexos III e V (atividades sujeitas ao Fator r); para os demais vale o que o DAS cobrou, no passo seguinte.`
                  : "O extrato não traz a receita dos 12 meses e a folha necessárias para refazer a conta pela tabela, então vale o que o DAS cobrou, no passo seguinte."}
              </p>
            )}
          </Step>

          <Step n={4} title="Conferência com o DAS que a Receita Federal calculou">
            <p>
              A receita bruta do período (RPA) é de <strong>{brl(result.declaredRevenue)}</strong>, dividida em{" "}
              {result.activities.length === 1 ? "uma atividade" : `${result.activities.length} atividades`}. O DAS é a
              alíquota efetiva aplicada a essa receita (art. 18, §3º), então dividir o DAS pela receita devolve a
              alíquota:
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Atividade</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                  <TableHead className="text-right">ISS no DAS</TableHead>
                  <TableHead className="text-right">Total do DAS</TableHead>
                  <TableHead className="text-right">Total ÷ receita</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.activities.map((activity, index) => (
                  <TableRow key={index}>
                    <TableCell className="whitespace-normal">
                      <Badge variant={activity.withheld ? "secondary" : "default"} className="mb-1">
                        {activity.withheld ? "ISS retido pelo tomador" : "ISS no DAS"}
                      </Badge>
                      <p className="max-w-xs text-xs text-muted-foreground">{activity.description}</p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{brl(activity.revenue)}</TableCell>
                    <TableCell className="text-right tabular-nums">{brl(activity.iss)}</TableCell>
                    <TableCell className="text-right tabular-nums">{brl(activity.total)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pct(activity.totalRate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              {result.activities.length > 1 && (
                <TableFooter>
                  <TableRow>
                    <TableCell>Soma</TableCell>
                    <TableCell className="text-right tabular-nums">{brl(result.declaredRevenue)}</TableCell>
                    <TableCell className="text-right tabular-nums">{brl(allIss)}</TableCell>
                    <TableCell className="text-right tabular-nums">{brl(allDas)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              )}
            </Table>
            {withheld.length > 0 && (
              <p>
                Quando o tomador retém o ISS, ele não entra no DAS e aparece como R$ 0,00. Dividir o extrato inteiro (
                {brl(allDas)} ÷ {brl(result.declaredRevenue)} = {pct((allDas / result.declaredRevenue) * 100, 4)}) daria
                um número menor que o verdadeiro, por isso a conta usa a atividade em que o ISS está dentro do DAS. A
                receita retida foi conferida mesmo assim: foi tributada pela mesma alíquota, sem a parcela do ISS.
              </p>
            )}
            {withheld.length === 0 && result.activities.length > 1 && (
              <p>
                Todas as atividades foram tributadas pela mesma alíquota (diferença máxima de{" "}
                {comma(String(RATE_TOLERANCE))} ponto percentual, que vem só do arredondamento dos centavos no DAS).
              </p>
            )}
            <Formula>
              Simples: {brl(ref.total)} ÷ {brl(ref.revenue)} = {pct(ref.totalRate, 4)}
            </Formula>
            {result.iss && (
              <Formula>
                ISS: {brl(ref.iss)} ÷ {brl(ref.revenue)} = {pct(ref.issRate, 4)}
              </Formula>
            )}
            {result.issOutside && (
              <p>
                O extrato informa <strong>“Impedido de recolher ICMS/ISS no DAS: Sim”</strong>: a receita passou do
                sublimite, então o ISS sai do DAS e é pago diretamente ao município, pela alíquota do município.
              </p>
            )}
            {check &&
              (rates.agrees ? (
                <Alert className="border-success/40">
                  <CheckCircle2 className="text-success" />
                  <AlertTitle>O DAS confere com a tabela da lei</AlertTitle>
                  <AlertDescription>
                    Pela tabela: Simples {pct(check.total, 4)}
                    {!check.outside && <>, ISS {pct(check.iss, 4)}</>}. Pelo DAS: Simples {pct(result.totalExact, 4)}
                    {result.iss && <>, ISS {pct(result.issExact, 4)}</>}. A pequena diferença, quando há, vem do
                    arredondamento de cada tributo do DAS para centavos. O resultado usa o valor da tabela, arredondado
                    para duas casas decimais, como pedem os emissores de NFSe.
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert>
                  <AlertTriangle />
                  <AlertTitle>A tabela não bate com o DAS</AlertTitle>
                  <AlertDescription>
                    <p>
                      Pela tabela: Simples {pct(check.total)}
                      {!check.outside && <>, ISS {pct(check.iss)}</>}. Pelo DAS: Simples {pct(result.totalExact)}
                      {result.iss && <>, ISS {pct(result.issExact)}</>}.
                    </p>
                    <p>
                      O resultado usa o DAS, que é o que a Receita Federal efetivamente cobrou. A diferença costuma vir
                      de uma atividade que não segue o Fator r, de receita de exportação ou de uma regra especial do
                      município. Se tiver dúvida, confirme com o seu contador.
                    </p>
                  </AlertDescription>
                </Alert>
              ))}
            {!check && <p>Os resultados são arredondados para duas casas decimais, como pedem os emissores de NFSe.</p>}
          </Step>

          <Step n={5} title="Para onde vai cada parte">
            <p>O mesmo DAS, tributo por tributo, mostra como a alíquota do Simples se divide:</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tributo</TableHead>
                  <TableHead className="text-right">Valor no DAS</TableHead>
                  <TableHead className="text-right">% da receita</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ref.taxes
                  .filter((tax) => tax.value > 0)
                  .map((tax) => (
                    <TableRow key={tax.name}>
                      <TableCell>{tax.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{brl(tax.value)}</TableCell>
                      <TableCell className="text-right tabular-nums">{pct((tax.value / ref.revenue) * 100, 4)}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right tabular-nums">{brl(ref.total)}</TableCell>
                  <TableCell className="text-right tabular-nums">{pct(ref.totalRate, 4)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </Step>

          {next && (
            <Step n={6} title={`E no período seguinte (${next.period})?`}>
              <p>
                No período de apuração {next.period}, a RBT12 deixa de contar {monthsBefore(result.period, 12)[0]} e passa a contar a receita de {result.period}. Ela já pode ser calculada com este extrato:
              </p>
              <Months months={next.months} total={next.rbt12} label={`RBT12 de ${next.period}`} />
              {next.check && nextTotal !== null ? (
                <p>
                  Pela mesma tabela, a alíquota efetiva de {next.period} será de{" "}
                  <strong>{pct(next.check.total, 4)}</strong>
                  {!next.check.outside && (
                    <>
                      {" "}
                      e a parcela do ISS de <strong>{pct(next.check.iss, 4)}</strong>
                    </>
                  )}{" "}
                  ({ORDINAL[next.check.faixa - 1]} faixa do Anexo {next.check.anexo}),{" "}
                  {nextTotal === total
                    ? "a mesma de hoje, arredondada."
                    : nextTotal > total
                      ? "mais alta que hoje, porque a receita dos 12 meses cresceu."
                      : "mais baixa que hoje, porque a receita dos 12 meses diminuiu."}{" "}
                  Isso supõe o mesmo Anexo: o Fator r de {next.period} usa a folha de {result.period}, que este extrato
                  ainda não tem. Confira no extrato de {next.period} quando ele sair.
                </p>
              ) : (
                <p>Com a RBT12 acima, o extrato de {next.period} mostrará a nova alíquota.</p>
              )}
            </Step>
          )}
        </CardContent>
      </Card>

      <Alert>
        <Info />
        <AlertTitle>Como usar na NFSe</AlertTitle>
        <AlertDescription>
          <p>
            Informe a alíquota do Simples Nacional ({pct(total)}) nas notas de serviços prestados a partir de{" "}
            {result.from}.
            {iss !== null &&
              ` Quando o tomador reter o ISS, a alíquota do ISS na nota é a parcela do ISS (${pct(iss)}).`}{" "}
            No mês seguinte, baixe o extrato novo no{" "}
            <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-4">
              portal do Simples Nacional
            </a>{" "}
            e envie aqui: as alíquotas mudam conforme a receita dos últimos 12 meses.
          </p>
        </AlertDescription>
      </Alert>
    </div>
  );
}

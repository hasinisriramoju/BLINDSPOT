import { Card, PageHeader, Badge } from './ui'

interface Props {
  title: string
  description: string
  owner: string
}

export default function ModulePlaceholder({
  title,
  description,
  owner,
}: Props) {
  return (
    <>
      <PageHeader title={title} description={description} />

      <Card className="flex min-h-64 flex-col items-center justify-center gap-4 text-center">
        <Badge>Development pending</Badge>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted">{owner}</p>
        <p className="text-sm text-muted">
          Module ready for development.
        </p>
      </Card>
    </>
  )
}

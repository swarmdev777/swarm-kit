# Use it with a framework

The kit needs an element that exists and somebody who calls `destroy`. Mount the targets first. Each cue finds its element by `data-target` when it starts.

These snippets show the shape. They are not part of the test suite.

## React

```jsx
function Desk({input}) {
  const root = useRef(null), crew = useRef(null)
  const [answer, setAnswer] = useState('')
  useEffect(() => {
    crew.current = createCrew(root.current, tasks)
    return () => crew.current.destroy()
  }, [])
  useEffect(() => {
    crew.current.run({read:input}).then(({status, values}) => {
      if (status === 'done') setAnswer(values.answer)
    })
  }, [input])
  return <main ref={root}><p data-target="answer">{answer}</p></main>
}
```

In strict mode React mounts twice. The first crew is destroyed, its run ends as `cancelled`, and the check of `status` ignores it.

## Vue

```js
const root = ref(null)
let crew
onMounted(() => { crew = createCrew(root.value, tasks) })
onUnmounted(() => crew.destroy())
watch(input, value => crew.run({read:value}).then(show))
```

## Svelte

```js
function desk(node, input) {
  const crew = createCrew(node, tasks)
  crew.run({read:input}).then(show)
  return {update:value => crew.run({read:value}).then(show), destroy:() => crew.destroy()}
}
```

## Server rendering

Importing the kit on a server is safe. Only `createCrew`, `createStage`, `createCursors` and `parsePage` need a browser, so call them after mounting. See the [crew](../api/crew.md) for all options.

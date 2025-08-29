import "./style.css";
import { Key, State, Body} from "./types.ts";
import { Viewport, Birb, Constants } from "./main.ts";
// Rendering (side effects)

/**
 * Brings an SVG element to the foreground.
 * @param elem SVG element to bring to the foreground
 */
const bringToForeground = (elem: SVGElement): void => {
    elem.parentNode?.appendChild(elem);
};

/**
 * Displays a SVG element on the canvas. Brings to foreground.
 * @param elem SVG element to display
 */
const show = (elem: SVGElement): void => {
    elem.setAttribute("visibility", "visible");
    bringToForeground(elem);
};

/**
 * Hides a SVG element on the canvas.
 * @param elem SVG element to hide
 */
const hide = (elem: SVGElement): void => {
    elem.setAttribute("visibility", "hidden");
};

/**
 * Creates an SVG element with the given properties.
 *
 * See https://developer.mozilla.org/en-US/docs/Web/SVG/Element for valid
 * element names and properties.
 *
 * @param namespace Namespace of the SVG element
 * @param name SVGElement name
 * @param props Properties to set on the SVG element
 * @returns SVG element
 */
const createSvgElement = (
    namespace: string | null,
    name: string,
    props: Record<string, string> = {},
): SVGElement => {
    const elem = document.createElementNS(namespace, name) as SVGElement;
    Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, v));
    return elem;
};

const createPipeView = (pipe: Body, canvas: SVGElement) => {
    const pipeView = createSvgElement(canvas.namespaceURI, "rect");
    //attr(bodyView, {id: body.id, x: body.xPos, y: body.yPos, width: body.width, heigh: body.height, fill: "green"});
    pipeView.setAttribute("id", String(pipe.id));
    pipeView.setAttribute("x", String(pipe.xPos));
    pipeView.setAttribute("y", String(pipe.yPos));
    pipeView.setAttribute("width", String(pipe.width));
    pipeView.setAttribute("height", String(pipe.height));
    pipeView.setAttribute("fill", "green");
    canvas.appendChild(pipeView);
    return pipeView;
}

const createBirbView = (birb: Body, canvas: SVGElement) => {
    const birdImg = createSvgElement(canvas.namespaceURI, "image", {
            href: "assets/birb.png",
            id: "birb",
            x: `${Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2}`,
            y: `${Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2}`,
            width: `${Birb.WIDTH}`,
            height: `${Birb.HEIGHT}`,
        });
    canvas.appendChild(birdImg);
    return birdImg;
}

export const render = (): ((s: State) => void) => {
    // Canvas elements
    const gameOver = document.querySelector("#gameOver") as SVGElement;
    const container = document.querySelector("#main") as HTMLElement;

    // Text fields
    const livesText = document.querySelector("#livesText") as HTMLElement;
    const scoreText = document.querySelector("#scoreText") as HTMLElement;

    const svg = document.querySelector("#svgCanvas") as SVGSVGElement;

    svg.setAttribute(
        "viewBox",
        `0 0 ${Viewport.CANVAS_WIDTH} ${Viewport.CANVAS_HEIGHT}`,
    );


    /**
     * Renders the current state to the canvas.
     *
     * In MVC terms, this updates the View using the Model.
     *
     * @param s Current state
     */
    return (s: State) => {

        if (s.gameEnd) {
            s.gamePipes.forEach(pipe => document.getElementById(pipe.id)!.remove())
            document.getElementById(s.birb.id)!.remove()
            show(gameOver);
            return s
        } else {
            hide(gameOver)
        }

        //function for rendering objects
        // if the object exists, it is updated. Otherwise it is created
        const updatePipeView = (canvas: SVGElement) => (renderBody: (body: Body, canvas: SVGElement) => SVGElement) => (body: Body) => { 
            const crerateBodyView = () => {
                const bodyView = renderBody(body, canvas);
                return bodyView;
            }
            const bodyView = document.getElementById(body.id) || crerateBodyView();
            bodyView.setAttribute("x", String(body.xPos));
            bodyView.setAttribute("y", String(body.yPos));
        };

        s.gamePipes.forEach(updatePipeView(svg)(createPipeView))
        s.exit.forEach(body => document.getElementById(body.id)!.remove())
        updatePipeView(svg)(createBirbView)(s.birb)
        scoreText.innerText = `${s.gameScore}`
        livesText.innerText = `${s.lives}`

        // Add birb to the main grid canvas
        // const birdImg = createSvgElement(svg.namespaceURI, "image", {
        //     href: "assets/birb.png",
        //     x: `${Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2}`,
        //     y: `${Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2}`,
        //     width: `${Birb.WIDTH}`,
        //     height: `${Birb.HEIGHT}`,
        // });
        // svg.appendChild(birdImg);


        // Draw a static pipe as a demonstration
        // const pipeGapY = 200; // vertical center of the gap
        // const pipeGapHeight = 100;

        // // Top pipe
        // const pipeTop = createSvgElement(svg.namespaceURI, "rect", {
        //     x: "150",
        //     y: "0",
        //     width: `${Constants.PIPE_WIDTH}`,
        //     height: `${pipeGapY - pipeGapHeight / 2}`,
        //     fill: "green",
        // });

        // // Bottom pipe
        // const pipeBottom = createSvgElement(svg.namespaceURI, "rect", {
        //     x: "150",
        //     y: `${pipeGapY + pipeGapHeight / 2}`,
        //     width: `${Constants.PIPE_WIDTH}`,
        //     height: `${Viewport.CANVAS_HEIGHT - (pipeGapY + pipeGapHeight / 2)}`,
        //     fill: "green",
        // });

        // svg.appendChild(pipeTop);
        // svg.appendChild(pipeBottom);
    };
};